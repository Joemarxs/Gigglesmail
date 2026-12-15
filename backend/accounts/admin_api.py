"""Staff-only user management for the in-app admin page: who is signed up, who is online, and their tokens."""
from datetime import timedelta

from django.db import transaction
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from wallet.models import TokenTransaction
from wallet.services import credit, expire_all_due, get_wallet, remove_tokens, upcoming_expiries

from .models import AdminEmail, User
from .services import delete_user

STAFF = [permissions.IsAdminUser]
ONLINE_WINDOW = timedelta(minutes=5)
PAGE = 30


def _row(user, now):
    wallet = getattr(user, "wallet", None)
    seen = user.last_seen
    return {
        "id": user.id, "email": user.email, "display_name": user.display_name, "phone": user.phone,
        "is_staff": user.is_staff, "is_active": user.is_active,
        "date_joined": user.date_joined, "last_login": user.last_login, "last_seen": seen,
        "online": bool(seen and now - seen <= ONLINE_WINDOW),
        "tokens": wallet.balance if wallet else 0,
    }


def _detail(user):
    now = timezone.now()
    data = _row(user, now)
    data["expiring"] = [{"tokens": n, "expires_at": at} for n, at in upcoming_expiries(user, 6)]
    data["transactions"] = [
        {"id": t.id, "kind": t.kind, "amount": t.amount, "balance_after": t.balance_after, "description": t.description, "created_at": t.created_at}
        for t in user.token_transactions.all()[:8]
    ]
    return data


def _users():
    return User.objects.select_related("wallet")


def _may_not_touch(request, user, verb):
    if user.pk == request.user.pk:
        return Response({"detail": f"You can't {verb} your own account."}, status=status.HTTP_400_BAD_REQUEST)
    if (user.is_staff or user.is_superuser) and not request.user.is_superuser:
        return Response({"detail": f"Only a superuser can {verb} another admin."}, status=status.HTTP_403_FORBIDDEN)
    return None


class AdminUserList(APIView):
    permission_classes = STAFF

    def get(self, request):
        expire_all_due()
        now = timezone.now()
        qs = _users().order_by(F("last_seen").desc(nulls_last=True), "-date_joined")
        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(Q(email__icontains=q) | Q(display_name__icontains=q) | Q(phone__icontains=q))
        flt = request.query_params.get("filter", "all")
        if flt == "online":
            qs = qs.filter(last_seen__gte=now - ONLINE_WINDOW)
        elif flt == "tokens":
            qs = qs.filter(wallet__balance__gt=0)
        elif flt == "notokens":
            qs = qs.exclude(wallet__balance__gt=0)
        elif flt == "suspended":
            qs = qs.filter(is_active=False)
        elif flt == "staff":
            qs = qs.filter(is_staff=True)
        try:
            offset = max(0, int(request.query_params.get("offset", 0)))
        except ValueError:
            offset = 0
        total = qs.count()
        rows = [_row(u, now) for u in qs[offset:offset + PAGE]]
        stats = {
            "total": User.objects.count(),
            "online": User.objects.filter(last_seen__gte=now - ONLINE_WINDOW).count(),
            "with_tokens": User.objects.filter(wallet__balance__gt=0).count(),
            "suspended": User.objects.filter(is_active=False).count(),
        }
        return Response({"count": total, "results": rows, "stats": stats, "next_offset": offset + PAGE if offset + PAGE < total else None})


class AdminUserDetail(APIView):
    permission_classes = STAFF

    def get(self, request, pk):
        expire_all_due()
        return Response(_detail(get_object_or_404(_users(), pk=pk)))

    def delete(self, request, pk):
        """Remove the account for good (cards, files, wallet, plans). Payment records stay, unlinked."""
        user = get_object_or_404(User, pk=pk)
        blocked = _may_not_touch(request, user, "delete")
        if blocked:
            return blocked
        delete_user(user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminUserSuspend(APIView):
    """Suspend (they can't log in and their open sessions stop working) or reactivate an account."""
    permission_classes = STAFF

    def post(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        suspend = bool(request.data.get("suspended", True))
        if suspend:
            blocked = _may_not_touch(request, user, "suspend")
            if blocked:
                return blocked
        user.is_active = not suspend
        user.save(update_fields=["is_active"])
        return Response(_detail(get_object_or_404(_users(), pk=pk)))


class AdminUserTokens(APIView):
    """Give tokens, take some back, or clear a wallet. Given tokens expire like any others."""
    permission_classes = STAFF

    @transaction.atomic
    def post(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        action = request.data.get("action")
        wallet = get_wallet(user, lock=True)
        if action == "clear":
            if wallet.balance:
                remove_tokens(user, wallet.balance, TokenTransaction.Kind.ADJUSTMENT, "Admin cleared your tokens")
            return Response(_detail(get_object_or_404(_users(), pk=pk)))
        try:
            amount = int(request.data.get("amount"))
        except (TypeError, ValueError):
            amount = 0
        if not 1 <= amount <= 100000:
            return Response({"amount": "Enter a whole number of tokens, 1 or more."}, status=status.HTTP_400_BAD_REQUEST)
        if action == "add":
            credit(user, amount, TokenTransaction.Kind.ADJUSTMENT, f"Admin gave you {amount} token{'s' if amount != 1 else ''}")
        elif action == "remove":
            if amount > wallet.balance:
                return Response({"amount": f"They only have {wallet.balance} token{'s' if wallet.balance != 1 else ''}."}, status=status.HTTP_400_BAD_REQUEST)
            remove_tokens(user, amount, TokenTransaction.Kind.ADJUSTMENT, f"Admin took back {amount} token{'s' if amount != 1 else ''}")
        else:
            return Response({"detail": "Choose add, remove or clear."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(_detail(get_object_or_404(_users(), pk=pk)))


class AdminEmailView(APIView):
    """GET: what has been sent. POST: send a message to everyone, to chosen people, or a test to yourself."""
    permission_classes = STAFF

    @staticmethod
    def _row(m):
        return {"id": m.id, "audience": m.audience, "subject": m.subject, "recipient_count": m.recipient_count,
                "sent_count": m.sent_count, "failed_count": m.failed_count, "finished": m.finished, "last_error": m.last_error,
                "sent_by": m.sent_by.email if m.sent_by else None, "created_at": m.created_at}

    def get(self, request):
        return Response([self._row(m) for m in AdminEmail.objects.select_related("sent_by")[:30]])

    def post(self, request):
        from .broadcast import MAX_ALL, MAX_SELECTED, start_send
        from cards.models import SiteSettings
        d = request.data
        subject = " ".join(str(d.get("subject") or "").split())
        message = str(d.get("message") or "").replace("\r\n", "\n").strip()
        audience = d.get("audience")
        if not subject or len(subject) > 150:
            return Response({"detail": "Write a subject of up to 150 letters."}, status=status.HTTP_400_BAD_REQUEST)
        if not message or len(message) > 10000:
            return Response({"detail": "Write a message of up to 10,000 letters."}, status=status.HTTP_400_BAD_REQUEST)
        live = User.objects.filter(is_active=True).exclude(email="")
        if audience == AdminEmail.Audience.TEST:
            users = [request.user]
        elif audience == AdminEmail.Audience.ALL:
            users = list(live[:MAX_ALL + 1])
            if len(users) > MAX_ALL:
                return Response({"detail": f"That is more than {MAX_ALL} people. Send to chosen people instead."}, status=status.HTTP_400_BAD_REQUEST)
        elif audience == AdminEmail.Audience.SELECTED:
            ids = d.get("user_ids")
            if not isinstance(ids, list) or not ids or len(ids) > MAX_SELECTED or not all(isinstance(i, int) for i in ids):
                return Response({"detail": f"Choose between 1 and {MAX_SELECTED} people."}, status=status.HTTP_400_BAD_REQUEST)
            users = list(live.filter(pk__in=ids))
            if not users:
                return Response({"detail": "None of the chosen people can receive email (suspended or removed)."}, status=status.HTTP_400_BAD_REQUEST)
        else:
            return Response({"detail": "Choose who to send to."}, status=status.HTTP_400_BAD_REQUEST)
        record = AdminEmail.objects.create(sent_by=request.user, audience=audience, subject=subject, message=message, recipient_count=len(users))
        start_send(record, users, SiteSettings.get().support_email)
        return Response(self._row(record), status=status.HTTP_201_CREATED)
