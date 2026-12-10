from rest_framework import serializers
from accounts.models import User
from copy import copy
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError

class ApplicationSerializer(serializers.ModelSerializer):
    modules_passed = serializers.SerializerMethodField()
    full_name = serializers.CharField(source='get_full_name', read_only=True)
    has_photo = serializers.SerializerMethodField()
    registration_course_title = serializers.CharField(source='registration_course.title', read_only=True, default=None)

    class Meta:
        model = User
        fields = ['id', 'email', 'full_name', 'study_number', 'military_unit', 'status', 'date_joined', 'has_photo', 'modules_passed', 'training_category', 'role', 'registration_course', 'registration_course_title']

    def get_modules_passed(self, obj):
        return self.context.get('learning', {}).get(obj.pk, {}).get('passed', False)

    def get_has_photo(self, obj):
        return bool(obj.photo)

class DecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=['approved', 'rejected'])


class UserAccountUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    study_number = serializers.CharField(required=False, max_length=50)
    email = serializers.EmailField(required=False, max_length=254)
    new_password = serializers.CharField(required=False, write_only=True, trim_whitespace=False, max_length=128)
    operator_password = serializers.CharField(required=False, write_only=True, trim_whitespace=False, max_length=4096)

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError('Бул почта башка аккаунтта колдонулат.')
        return value

    def validate_study_number(self, value):
        value = value.strip()
        if User.objects.filter(study_number__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError('Бул окуу номери башка аккаунтта колдонулат.')
        return value

    def validate(self, attrs):
        if 'study_number' in attrs and not self.context.get('allow_study_number'):
            raise serializers.ValidationError('Окуу номерин бул жерден өзгөртүүгө болбойт.')
        if set(self.initial_data) - set(self.fields):
            raise serializers.ValidationError('Аты-жөнүн, почтаны жана сырсөздү гана өзгөртүүгө болот.')
        if not any(field in attrs for field in ('full_name', 'study_number', 'email', 'new_password')):
            raise serializers.ValidationError('Өзгөртүлө турган маалыматты киргизиңиз.')
        sensitive = 'new_password' in attrs or ('email' in attrs and attrs['email'] != self.instance.email)
        if sensitive and not self.context['request'].user.check_password(attrs.get('operator_password', '')):
            raise serializers.ValidationError({'operator_password': 'Өзүңүздүн учурдагы сырсөзүңүздү туура киргизиңиз.'})
        if 'new_password' in attrs:
            prospective = copy(self.instance)
            prospective.email = attrs.get('email', prospective.email)
            if 'full_name' in attrs:
                prospective.first_name, prospective.last_name = attrs['full_name'], ''
            try:
                validate_password(attrs['new_password'], prospective)
            except DjangoValidationError as error:
                raise serializers.ValidationError({'new_password': error.messages})
        attrs.pop('operator_password', None)
        return attrs
