from django.db import migrations, models


def fill_labels(apps, schema_editor):
    """Keep what each old payment was for before the plan tables go away."""
    Payment = apps.get_model("wallet", "Payment")
    for p in Payment.objects.select_related("plan", "package"):
        label = f"{p.plan.name} plan" if p.plan_id else (p.package.name if p.package_id else "")
        Payment.objects.filter(pk=p.pk).update(label=label[:80])


class Migration(migrations.Migration):

    dependencies = [
        ("wallet", "0005_token_expiry"),
    ]

    operations = [
        migrations.AddField(
            model_name="payment",
            name="label",
            field=models.CharField(blank=True, help_text="What was bought, e.g. the bundle name", max_length=80),
        ),
        migrations.RunPython(fill_labels, migrations.RunPython.noop),
        migrations.RemoveField(model_name="payment", name="plan"),
        migrations.DeleteModel(name="Subscription"),
        migrations.DeleteModel(name="SubscriptionPlan"),
    ]
