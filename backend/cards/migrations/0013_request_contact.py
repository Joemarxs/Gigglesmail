from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("cards", "0012_card_durations")]

    operations = [
        migrations.RenameField("customdesignrequest", "phone", "contact"),
        migrations.AlterField(
            "customdesignrequest", "contact",
            models.CharField(max_length=80, help_text="WhatsApp number, phone number or WhatsApp username the customer wants to be reached on."),
        ),
    ]
