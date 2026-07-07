# AuraBooking recommender training

## Runtime AuraBooking model

The recommendations API clones the pretrained Kaggle Biased Matrix Factorization
artifact and fine-tunes it with AuraBooking's confirmed bookings and event visits.
Aura user and event IDs use a separate negative namespace, so equal numeric IDs
from the two systems can never be mistaken for the same entity. New Aura vectors
start from the centroid of the pretrained Kaggle latent space and are then updated
from real application interactions.

The runtime algorithm intentionally has one simple personalized ranking path:

1. A visit is rating `4` and a confirmed booking is rating `5`.
2. The Kaggle model is cloned and fine-tuned with those Aura ratings.
3. The model predicts one score for every published event.
4. An event sharing a category with a booked event receives `+1.0`. If it does
   not, but shares a category with a visited event, it receives `+0.4`.
5. Booked and owned events are removed, then the remaining events are sorted by
   the final score.

A user with no visits or bookings has no personal vector yet, so only that user
receives the popularity fallback.

The transferred model is kept in process memory and is rebuilt after an API
restart on the first recommendations request. It is also rebuilt when Aura
interactions or the configured pretrained artifact change. Request handling never
writes over the pretrained model artifact.

## Pretrained Kaggle model

Train the Biased Matrix Factorization model offline from the Kaggle event dataset.

Development smoke test:

```bash
cd backend
.venv/bin/python -m app.ml.train_recommender \
  --dataset-dir ../dataset/rel_event_csvs \
  --output /tmp/aura_bmf_test.pkl \
  --max-interactions 2000 \
  --epochs 2 \
  --factors 4
```

Production/full training:

```bash
cd backend
.venv/bin/python -m app.ml.train_recommender \
  --dataset-dir ../dataset/rel_event_csvs \
  --output app/ml/artifacts/bmf_model.pkl \
  --factors 32 \
  --epochs 40 \
  --learning-rate 0.01 \
  --regularization 0.05
```

The API loads `app/ml/artifacts/bmf_model.pkl` lazily on the first recommendations
request. To use another artifact path:

```bash
export AURA_RECOMMENDER_MODEL_PATH=/absolute/path/to/bmf_model.pkl
```

The Kaggle artifact is required by the runtime recommender. If it is missing, the
API keeps working with the popularity fallback, but it does not claim to provide
model-based personalization.
