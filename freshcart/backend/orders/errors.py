class OrderError(Exception):
    """A business-rule problem (out of stock, can't cancel, ...)."""

    def __init__(self, message, items=None):
        super().__init__(message)
        self.message = message
        self.items = items or []
