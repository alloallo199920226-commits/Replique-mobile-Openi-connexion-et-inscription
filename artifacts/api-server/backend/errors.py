class ApiError(Exception):
    def __init__(self, message, status=400, code="invalid_request"):
        super().__init__(message)
        self.message, self.status, self.code = message, status, code


def require(condition, message, status=400, code="invalid_request"):
    if not condition:
        raise ApiError(message, status, code)


def money(value):
    require(type(value) is int and 0 < value <= 500_000_000, "Montant entier positif requis (maximum 500 000 000 FCFA).")
    return value


def text(value, name, maximum=256):
    require(isinstance(value, str) and bool(value.strip()) and len(value) <= maximum, f"{name} invalide.")
    return value.strip()


def identifier(value):
    from uuid import UUID
    try:
        return str(UUID(str(value)))
    except (ValueError, TypeError, AttributeError):
        raise ApiError("Identifiant invalide.")
