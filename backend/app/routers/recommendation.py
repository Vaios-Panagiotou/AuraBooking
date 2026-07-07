from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.recommendation import Event_Visit_Response, Recommendation_Event_Response
from app.security import Auth_Data, get_user_auth
from app.utils import user as utils_user
from app.utils import recommendation as utils_recommendation


router = APIRouter(prefix="/api", tags=["Recommendations"])


@router.post(
    "/events/{id}/visit",
    summary="Record that the authenticated user visited an event details page",
    responses={
        401: {"description": "JWT Issues"},
        404: {"description": "Event not found"},
    },
    status_code=200,
    response_model=Event_Visit_Response,
)
def record_event_visit(
    id: int = Path(gt=0),
    auth_data: Auth_Data = Depends(get_user_auth),
    db: Session = Depends(get_db),
):
    utils_user.require_role(auth_data, [])
    return utils_recommendation.record_event_visit(db, auth_data.id, id)


@router.get(
    "/recommendations",
    summary="Recommend events using pretrained and Aura-fine-tuned Biased Matrix Factorization",
    responses={401: {"description": "JWT Issues"}},
    status_code=200,
    response_model=list[Recommendation_Event_Response],
)
def get_recommendations(
    limit: int = Query(default=10, ge=1, le=50),
    auth_data: Auth_Data = Depends(get_user_auth),
    db: Session = Depends(get_db),
):
    utils_user.require_role(auth_data, [])
    recommendations = utils_recommendation.recommend_events(db, auth_data.id, limit)
    return [
        Recommendation_Event_Response(
            id=item.event.id,
            title=item.event.title,
            type=item.event.type,
            venue=item.event.venue,
            city=item.event.city,
            country=item.event.country,
            start_time=item.event.start_time,
            end_time=item.event.end_time,
            capacity=item.event.capacity,
            state=item.event.state,
            description=item.event.description,
            min_ticket_price=item.min_ticket_price,
            score=item.score,
            reason=item.reason,
            reason_code=item.reason_code,
            model_score=item.model_score,
            category_bonus=item.category_bonus,
            matched_categories=list(item.matched_categories),
        )
        for item in recommendations
    ]
