from django.db import migrations, models

# The ten groups the site started with. They are only added once, so an admin can rename, reorder or delete them afterwards.
STARTER = [
    ("birthday", "Birthday"), ("love", "Love"), ("flowers", "Flowers"), ("wedding", "Wedding"), ("surprise", "Surprise"),
    ("christmas", "Christmas"), ("celebration", "Celebration"), ("playful", "Playful"), ("event", "Event"), ("sympathy", "Sympathy"),
]


def add_starter(apps, schema_editor):
    Category = apps.get_model("cards", "Category")
    if Category.objects.exists():
        return
    Category.objects.bulk_create([Category(slug=s, name=n, sort_order=(i + 1) * 10) for i, (s, n) in enumerate(STARTER)])


class Migration(migrations.Migration):
    dependencies = [("cards", "0014_privacy_text")]

    operations = [
        migrations.CreateModel(
            name="Category",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=40)),
                ("slug", models.SlugField(max_length=40, unique=True)),
                ("sort_order", models.PositiveIntegerField(default=0)),
                ("is_active", models.BooleanField(default=True, help_text="Off: no button on the Designs page (its cards still show under All)")),
            ],
            options={"verbose_name_plural": "categories", "ordering": ("sort_order", "name")},
        ),
        migrations.AlterField(
            model_name="cardtemplate", name="category",
            field=models.CharField(blank=True, db_index=True, max_length=40, help_text="The slug of a Category (set in Admin → Categories). Empty means it only shows under All."),
        ),
        migrations.RunPython(add_starter, migrations.RunPython.noop),
    ]
