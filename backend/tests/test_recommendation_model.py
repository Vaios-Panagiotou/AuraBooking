import unittest
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import patch

from app.services import recommender_service
from app.utils.recommendation import (
    BiasedMatrixFactorization,
    Interaction,
    _aura_model_id,
    _category_bonus,
    _live_model,
    _matched_category_names,
    _personalized_reason_code,
    _popular_events,
)


class LiveRecommendationModelTests(unittest.TestCase):
    def setUp(self):
        recommender_service.clear_live_model()

    def tearDown(self):
        recommender_service.clear_live_model()

    @staticmethod
    def pretrained_model():
        model = BiasedMatrixFactorization(factors=4, epochs=5, seed=7)
        model.fit([
            Interaction(user_id=1001, event_id=2001, rating=5.0),
            Interaction(user_id=1001, event_id=2002, rating=4.0),
            Interaction(user_id=1002, event_id=2001, rating=4.5),
            Interaction(user_id=1002, event_id=2003, rating=5.0),
        ])
        return model

    def test_live_model_uses_aura_user_and_event_ids(self):
        interactions = [
            Interaction(user_id=101, event_id=11, rating=5.0),
            Interaction(user_id=101, event_id=12, rating=4.0),
            Interaction(user_id=202, event_id=11, rating=5.0),
            Interaction(user_id=202, event_id=13, rating=4.8),
        ]

        pretrained = self.pretrained_model()
        model = _live_model(interactions, pretrained)

        self.assertIsNotNone(model)
        self.assertTrue(set(pretrained.user_index).issubset(model.user_index))
        self.assertTrue(set(pretrained.item_index).issubset(model.item_index))
        self.assertTrue({_aura_model_id(101), _aura_model_id(202)}.issubset(model.user_index))
        self.assertTrue({_aura_model_id(11), _aura_model_id(12), _aura_model_id(13)}.issubset(model.item_index))
        self.assertNotIn(_aura_model_id(101), pretrained.user_index)
        self.assertNotIn(_aura_model_id(11), pretrained.item_index)

    def test_model_is_retrained_when_database_interactions_change(self):
        initial = [
            Interaction(user_id=1, event_id=10, rating=4.0),
            Interaction(user_id=2, event_id=10, rating=5.0),
            Interaction(user_id=2, event_id=20, rating=4.0),
        ]
        changed = [
            *initial,
            Interaction(user_id=1, event_id=20, rating=3.0),
        ]

        pretrained = self.pretrained_model()
        first_model = _live_model(initial, pretrained)
        cached_model = _live_model(initial, pretrained)
        refreshed_model = _live_model(changed, pretrained)

        self.assertIs(first_model, cached_model)
        self.assertIsNot(first_model, refreshed_model)
        self.assertEqual(
            recommender_service.get_live_model_metadata()["interactions"],
            4,
        )

    def test_pretrained_model_handles_isolated_aura_histories(self):
        isolated = [
            Interaction(user_id=1, event_id=10, rating=5.0),
            Interaction(user_id=2, event_id=20, rating=5.0),
        ]

        model = _live_model(isolated, self.pretrained_model())

        self.assertIsNotNone(model)
        self.assertIn(_aura_model_id(1), model.user_index)
        self.assertIn(_aura_model_id(10), model.item_index)

    def test_fine_tuning_changes_the_pretrained_prediction(self):
        pretrained = self.pretrained_model()
        baseline = pretrained.global_mean
        interactions = [Interaction(user_id=1, event_id=10, rating=4.0)]

        model = _live_model(interactions, pretrained)
        prediction = model.predict(_aura_model_id(1), _aura_model_id(10))

        self.assertNotAlmostEqual(prediction, baseline)

    def test_missing_pretrained_model_never_creates_a_runtime_model(self):
        interactions = [Interaction(user_id=1, event_id=10, rating=5.0)]

        self.assertIsNone(_live_model(interactions, None))

    def test_booked_category_bonus_has_priority_over_visited_category(self):
        event = SimpleNamespace(categories=[
            SimpleNamespace(id=2, name="Music"),
            SimpleNamespace(id=3, name="Technology"),
        ])

        self.assertEqual(_category_bonus(event, {2}, {3}), 1.0)
        self.assertEqual(_category_bonus(event, set(), {3}), 0.4)
        self.assertEqual(_category_bonus(event, {8}, {9}), 0.0)
        self.assertEqual(_matched_category_names(event, {2}), ("Music",))
        self.assertEqual(_personalized_reason_code(1.0), "category_booked")
        self.assertEqual(_personalized_reason_code(0.4), "category_visited")
        self.assertEqual(_personalized_reason_code(0.0), "visit_history")

    @patch("app.utils.recommendation._event_popularity", return_value={})
    def test_popularity_fallback_returns_candidates_with_zero_score(self, _popularity):
        event = SimpleNamespace(
            id=7,
            start_time=datetime(2026, 9, 20, 18, 0),
            ticket_types=[],
        )

        recommendations = _popular_events(object(), [event], set(), 6, "popular")

        self.assertEqual(len(recommendations), 1)
        self.assertEqual(recommendations[0].event.id, 7)
        self.assertEqual(recommendations[0].score, 0.0)
        self.assertEqual(recommendations[0].reason, "popular")
        self.assertEqual(recommendations[0].reason_code, "cold_start_popularity")


if __name__ == "__main__":
    unittest.main()
