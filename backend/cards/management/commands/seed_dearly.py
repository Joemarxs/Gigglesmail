"""Creates/updates the template catalogue, token bundles and starter music. Safe to re-run."""
from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand

from cards.models import CardTemplate, Category, MusicTrack
from wallet.models import TokenPackage

RETIRED = ["confetti-parade", "purrfect-question", "picnic-basket"]

TEMPLATES = [
    dict(key="golden-hour", name="Golden Hour", category="birthday", token_cost=2, accent="#C9A96E",
         paper="#FFF8F0", sort_order=1,
         tagline="A cream envelope sealed in gold, with a heartfelt letter inside.",
         description="Tap the gold seal, the flap lifts, confetti falls and your letter slides up. "
                     "Made for birthdays, thank-yous and words for the people who raised the bar."),
    dict(key="velvet-rose", name="Velvet Rose", category="love", token_cost=3, accent="#A02040",
         paper="#2A0A14", sort_order=2, is_new=True,
         tagline="A wax-sealed love letter on candlelit velvet.",
         description="A real cream envelope with a rose wax seal on deep red velvet. They tap the seal, it cracks, "
                     "the flap opens and your letter appears on aged paper. For Valentine's, anniversaries and proposals."),
]

TEMPLATES += [
    dict(key="secret-garden", name="Secret Garden", category="love", token_cost=4, accent="#E8798E",
         paper="#F9D5E2", sort_order=5, is_new=True, supports_photos=True,
         tagline="A secret code, a real bouquet, and a letter tucked in the flowers.",
         description="They type your secret code, and a bouquet of roses and peonies appears with a little letter in it. "
                     "Tap it, the letter lifts out, floats forward and opens onto aged paper, followed by your polaroids and reasons."),
    dict(key="wildflower-notes", name="Wildflower Notes", category="love", token_cost=3, accent="#F0745A",
         paper="#FFE1C8", sort_order=6, is_new=True,
         tagline="A wrapped bouquet where every flower hides a note.",
         description="They unwrap the paper, the flowers bloom one by one, and each tap opens a handwritten note. "
                     "Read them all and a last message appears. For Mother's Day, thank-yous and birthdays."),
    dict(key="scratch-keep", name="Scratch & Keep", category="playful", token_cost=3, accent="#E9A9B9",
         paper="#F6EBDD", sort_order=7, is_new=True, supports_photos=True,
         tagline="Sparkly scratch-off cards that hide your messages, then a bouquet blooms.",
         description="A scrapbook page of taped polaroid cards covered in glitter foil. They scratch with a finger to reveal "
                     "each message or photo, and when the last one is found a bouquet blooms with your closing words."),
    dict(key="front-door", name="Knock Knock", category="playful", token_cost=3, accent="#7BA38C",
         paper="#E9F1EA", sort_order=8, is_new=True, supports_photos=True,
         tagline="Knock, walk in, light the lamp and the fire, put the kettle on.",
         description="A story in four scenes: the doorstep, a dark hallway, a cold living room and a kitchen. Each tap warms the house and reveals a line of your message, then your letter, photos and wishes."),
    dict(key="treasure-chest", name="Treasure Chest", category="playful", token_cost=3, accent="#D9A441",
         paper="#1B2A49", sort_order=10, is_new=True,
         tagline="A beach at sunset, a treasure map, an X in the sand and a chest.",
         description="A quiet beach, an old map and a red X. They dig the spot, find a locked chest, unlock it, and treasures rise out one by one, each with a line about what they mean to you, then a sealed scroll holds your letter."),
    dict(key="surprise-party", name="Surprise!", category="birthday", token_cost=5, accent="#F2B544",
         paper="#0A0C12", sort_order=0, is_new=True, supports_photos=True,
         tagline="A dark room, a light switch, and a cake waiting to be blown out.",
         description="They step into a dark room and flip the light switch. The party appears, they make a wish and blow out the candles, "
                     "then open three gifts: your letter, your photos and a surprise message."),
    dict(key="tree-lights", name="Light the Tree", category="christmas", token_cost=5, accent="#D9A441",
         paper="#0B0F18", sort_order=0, is_new=True, supports_photos=True,
         tagline="A dark room, a quiet tree, and one tap that lights it up.",
         description="They walk into a snowy, moonlit room with an unlit tree, tap to light it, and the whole room warms up. "
                     "Three gifts glow underneath: your letter on aged paper, your photos, and a wish."),
    dict(key="birthday-bouquet", name="Birthday Bouquet", category="birthday", token_cost=4, accent="#E58AA3",
         paper="#2A1E1B", sort_order=0, is_new=True, supports_photos=True,
         tagline="Pick a bouquet, add your photos and a favourite song, and send it.",
         description="They open a real bouquet as petals drift down and confetti bursts, read your letter on aged paper, "
                     "watch your photos drop onto the screen, and make a wish. Add a YouTube link to play your song while they open it."),
    dict(key="christmas-cracker", name="Pull the Cracker", category="christmas", token_cost=4, accent="#8A2D4A",
         paper="#2A1A10", sort_order=1, is_new=True,
         tagline="A real Christmas cracker on a candlelit table. Pull it, hear the bang, find the joke and the gift.",
         description="Drag the ends of a burgundy and gold cracker apart. It goes off with a burst of confetti, a paper crown and a joke tumble out, and your message waits in the little gift. Made for phones and big screens."),
    dict(key="santa-delivery", name="Santa's Delivery", category="christmas", token_cost=5, accent="#B3202A",
         paper="#0B1424", sort_order=1, is_new=True,
         tagline="Santa's sleigh crosses the moon, lands at their door and leaves a sealed letter.",
         description="A cinematic Christmas delivery: the sleigh flies over a snowy village, lands at a cottage, and Santa leaves a gift and a wax-sealed letter on the doorstep. They tap the seal, it cracks open and your message appears. Made for phones and big screens."),
    dict(key="christmas-film", name="The Light Left On", category="christmas", token_cost=5, accent="#D9A441",
         paper="#2A1A10", sort_order=1, is_new=True,
         tagline="A short film of a snowy evening, ending on a gift only they can open.",
         description="A cinematic Christmas story: a snowy street, a glowing window, a gift wrapped by hand, a note, the tree lights and a gift under the tree. Tap it and your message appears."),
    dict(key="gift-box", name="Gift Box", category="playful", token_cost=3, accent="#E58AA3",
         paper="#FFE4EA", sort_order=12, is_new=True,
         tagline="Untie the satin bow, lift the lid, find your coupons.",
         description="A real pink gift box with a gold satin bow. Tap the bow to untie it, the lid lifts off, and coupons of promises rise out of the tissue beside your letter."),
    dict(key="music-box", name="Music Box", category="love", token_cost=3, accent="#8A4F7D",
         paper="#3A1B3F", sort_order=13, is_new=True,
         tagline="A real walnut music box with keys you can play.",
         description="Open the lid and press the brass keys. Each one rings a note and brings up the next line of your message on the velvet lining. There is a lullaby button too."),
    dict(key="wedding-arch", name="Garden Gates", category="wedding", token_cost=4, accent="#E58AA3",
         paper="#FBE3E6", sort_order=14, is_new=True,
         tagline="The garden gates swing open on your wedding invitation.",
         description="A flower arch with white garden gates. They open to reveal the date, venue, schedule, dress code and RSVP."),
    dict(key="ring-box", name="The Ring Box", category="wedding", token_cost=4, accent="#C99A3B",
         paper="#233A6E", sort_order=15, is_new=True,
         tagline="A velvet ring box opens with a sparkle, then your invitation.",
         description="A velvet ring box. The lid lifts on a glittering ring, then the full wedding invitation unfolds."),
    dict(key="snow-globe", name="Snow Globe", category="christmas", token_cost=3, accent="#9B2335",
         paper="#24407A", sort_order=16, is_new=True,
         tagline="Shake the globe, step into the cabin, light the fire.",
         description="Shake the snow globe, look closer at the glowing cabin, step inside, light the fire and open the present under the tree before your Christmas card appears."),
    dict(key="shake-globe", name="Shake Globe", category="christmas", token_cost=3, accent="#9B2335",
         paper="#14224A", sort_order=20, is_new=True,
         tagline="A real glass globe. Shake it and the snow swirls around your cabin.",
         description="A glass snow globe on a walnut base. Tap it, drag it or shake your phone and the snow swirls, then settles to reveal your words. Your letter waits underneath."),
    dict(key="christmas-tree", name="Christmas Tree", category="christmas", token_cost=3, accent="#2F7D4E",
         paper="#1D3566", sort_order=17, is_new=True,
         tagline="Open the present, light the tree, read a note on every ornament.",
         description="A tree that lights up when the present is opened. Each ornament hides a note, and a last present waits at the end."),
    dict(key="birthday-cake", name="Birthday Cake", category="birthday", token_cost=3, accent="#E77FA0",
         paper="#F1F0EE", sort_order=18, is_new=True,
         tagline="Lift the glass dome, light the candles, blow them out.",
         description="A pink cake under a glass dome. Lift the dome, make a wish, tap each flame to blow it out and the first slice is cut, then read your message."),
    dict(key="balloon-bunch", name="Balloon Bunch", category="birthday", token_cost=3, accent="#4D96FF",
         paper="#BFE3FF", sort_order=19, is_new=True,
         tagline="Pop each balloon to read what is hiding inside.",
         description="A bunch of balloons tied to a wrapped gift. Release them, pop them one by one and every pop opens a note."),
]

PACKAGES = [
    dict(name="Starter", tokens=5, price=250, tagline="Enough for two cards", sort_order=1),
    dict(name="Sweet spot", tokens=15, price=600, tagline="Best for the season of birthdays", is_featured=True,
         sort_order=2),
    dict(name="Party pack", tokens=40, price=1400, tagline="For planners, families and small businesses",
         sort_order=3),
]

MUSIC = [
    dict(title="Birthday Music Box", mood="birthday", file="birthday-music-box.mp3", sort_order=1),
    dict(title="Velvet Night", mood="romantic", file="velvet-night.mp3", sort_order=2),
    dict(title="Sherbet Pop", mood="playful", file="sherbet-pop.mp3", sort_order=3),
    dict(title="Golden Chimes", mood="calm", file="golden-chimes.mp3", sort_order=4),
    dict(title="Jingle Bells", mood="christmas", file="jingle-bells.mp3", sort_order=5),
]

MUSIC_DIR = Path(__file__).resolve().parents[3] / "seed" / "music"


class Command(BaseCommand):
    help = "Seed templates, token bundles and starter music"

    def add_arguments(self, parser):
        parser.add_argument("--missing-only", action="store_true",
                            help="Only add what does not exist yet; never overwrite edited names or prices")

    def handle(self, *args, **options):
        missing_only = options.get("missing_only")
        known = set(Category.objects.values_list("slug", flat=True))   # a category the admin deleted is not brought back
        for data in TEMPLATES:
            key = data["key"]
            fields = {k: v for k, v in data.items() if k != "key"}
            fields["category"] = fields["category"] if fields["category"] in known else ""
            if missing_only:
                _, created = CardTemplate.objects.get_or_create(key=key, defaults=fields)
            else:
                _, created = CardTemplate.objects.update_or_create(key=key, defaults=fields)
            self.stdout.write(f"{'Created' if created else 'Updated'} template {key}")

        for key in RETIRED:
            tpl = CardTemplate.objects.filter(key=key).first()
            if not tpl:
                continue
            if tpl.cards.exists():
                CardTemplate.objects.filter(pk=tpl.pk).update(is_active=False)
                self.stdout.write(f"Hid retired template {key} (cards still use it)")
            else:
                tpl.delete()
                self.stdout.write(f"Removed template {key}")

        # starter bundles only on a brand-new database, so bundles an admin renamed or deleted stay that way
        starter_bundles_ok = not (missing_only and TokenPackage.objects.exists())
        for data in PACKAGES:
            name = data.pop("name")
            if missing_only:
                if starter_bundles_ok:
                    TokenPackage.objects.get_or_create(name=name, defaults=data)
            else:
                TokenPackage.objects.update_or_create(name=name, defaults=data)
            data["name"] = name
        self.stdout.write(f"Token bundles ready ({len(PACKAGES)})")

        starter_music_ok = not (missing_only and MusicTrack.objects.exists())   # same rule for the starter tracks
        for data in MUSIC:
            if not starter_music_ok or MusicTrack.objects.filter(title=data["title"]).exists():
                continue
            path = MUSIC_DIR / data["file"]
            if not path.exists():
                self.stdout.write(self.style.WARNING(f"Missing {path}; run seed/make_music.py"))
                continue
            track = MusicTrack(title=data["title"], artist="Giggles Mail Studio", mood=data["mood"],
                               sort_order=data["sort_order"],
                               license_note="Original synthesized track made for Giggles Mail. Free to use.")
            with path.open("rb") as fh:
                track.file.save(data["file"], File(fh), save=True)
            self.stdout.write(f"Added track {data['title']}")
        self.stdout.write(self.style.SUCCESS("Giggles Mail is seeded."))
