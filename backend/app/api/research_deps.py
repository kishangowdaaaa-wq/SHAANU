
from fastapi import Depends, HTTPException, status

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.models.user import User


def get_research_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    settings = get_settings()

    allowed_emails = {
        email.lower()
        for email in settings.research_admin_emails
    }

    if current_user.email.lower() not in allowed_emails:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Research Studio administrator access required.",
        )

    return current_user
