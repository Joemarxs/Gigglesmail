from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("cards", "0013_request_contact")]

    operations = [
        migrations.AddField(model_name="sitesettings", name="privacy_text", field=models.TextField(blank=True, help_text="The Privacy Policy page. Empty means the starter text is shown.")),
        migrations.AddField(model_name="sitesettings", name="privacy_updated_at", field=models.DateTimeField(blank=True, null=True)),
    ]
