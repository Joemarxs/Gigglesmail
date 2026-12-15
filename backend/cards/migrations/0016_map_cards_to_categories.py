from django.db import migrations

# Maps each card to the categories the owner keeps (birthday, love, graduation, wedding,
# christmas, playful, event). Only fills cards that are uncategorised or point at a category
# that no longer exists, so choices made in the admin are never overwritten.
MAPPING = {
    "golden-hour": "birthday",
    "surprise-party": "birthday",
    "birthday-bouquet": "birthday",
    "birthday-cake": "birthday",
    "balloon-bunch": "birthday",
    "party-barrel": "birthday",
    "velvet-rose": "love",
    "secret-garden": "love",
    "wildflower-notes": "love",
    "music-box": "love",
    "vintage-radio": "love",
    "wax-letter": "love",
    "secret-ink": "love",
    "airmail": "love",
    "wedding-arch": "wedding",
    "ring-box": "wedding",
    "tree-lights": "christmas",
    "christmas-cracker": "christmas",
    "santa-delivery": "christmas",
    "christmas-film": "christmas",
    "snow-globe": "christmas",
    "shake-globe": "christmas",
    "christmas-tree": "christmas",
    "scratch-keep": "playful",
    "front-door": "playful",
    "treasure-chest": "playful",
    "gift-box": "playful",
    "paper-theatre": "playful"
}


def forward(apps, schema_editor):
    Category = apps.get_model("cards", "Category")
    CardTemplate = apps.get_model("cards", "CardTemplate")
    existing = set(Category.objects.values_list("slug", flat=True))
    for key, slug in MAPPING.items():
        if slug not in existing:
            continue
        for card in CardTemplate.objects.filter(key=key):
            if not card.category or card.category not in existing:
                card.category = slug
                card.save(update_fields=["category"])


class Migration(migrations.Migration):
    dependencies = [("cards", "0015_categories")]
    operations = [migrations.RunPython(forward, migrations.RunPython.noop)]
