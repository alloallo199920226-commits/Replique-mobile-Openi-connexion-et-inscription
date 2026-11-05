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


def withdrawal_money(value):
    # Withdrawals have no business maximum. The signed BIGINT ceiling is only
    # the storage limit; actual requests remain bounded by the user's balance.
    require(type(value) is int and 0 < value <= 9_223_372_036_854_775_807,
            "Montant de retrait entier positif requis.")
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
