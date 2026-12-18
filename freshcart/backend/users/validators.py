from django.core.validators import RegexValidator

# Indian mobile numbers: 10 digits starting 6-9 (an optional +91 / 0 prefix is
# stripped by `normalize_phone` before validation).
phone_validator = RegexValidator(
    r"^[6-9]\d{9}$", "Enter a valid 10-digit Indian mobile number."
)
pincode_validator = RegexValidator(r"^[1-9]\d{5}$", "Enter a valid 6-digit PIN code.")


def normalize_phone(value):
    digits = "".join(ch for ch in str(value or "") if ch.isdigit())
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    return digits
