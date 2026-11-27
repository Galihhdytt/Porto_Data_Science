from typing import List
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import RobustScaler

app = FastAPI(
    title="CustomerInsight Python ML Service",
    description="Scikit-learn RFM Clustering API (log1p + RobustScaler + KMeans k=3)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class RFMInputRecord(BaseModel):
    customerId: str
    recency: float
    frequency: float
    monetary: float


class SegmentRequest(BaseModel):
    records: List[RFMInputRecord]
    n_clusters: int = 3
    random_state: int = 42
    n_init: int = 20


@app.get("/health")
def health():
    return {
        "status": "ok",
        "engine": "python-sklearn",
        "library": "scikit-learn",
    }


@app.post("/segment")
def segment_customers(payload: SegmentRequest):
    if len(payload.records) < payload.n_clusters:
        raise HTTPException(
            status_code=400,
            detail=f"Minimal {payload.n_clusters} pelanggan dibutuhkan untuk clustering.",
        )

    df = pd.DataFrame([r.model_dump() for r in payload.records])
    df["log_frequency"] = np.log1p(np.maximum(df["frequency"], 0))
    df["log_monetary"] = np.log1p(np.maximum(df["monetary"], 0))

    features = df[["recency", "log_frequency", "log_monetary"]].values

    scaler = RobustScaler()
    scaled = scaler.fit_transform(features)

    kmeans = KMeans(
        n_clusters=payload.n_clusters,
        random_state=payload.random_state,
        n_init=payload.n_init,
    )
    labels = kmeans.fit_predict(scaled)

    sil = float(
        silhouette_score(
            scaled,
            labels,
            sample_size=min(1200, len(scaled)),
            random_state=payload.random_state,
        )
    )

    return {
        "engine": "python-sklearn",
        "pythonIntegrated": True,
        "labels": labels.tolist(),
        "logFrequency": df["log_frequency"].tolist(),
        "logMonetary": df["log_monetary"].tolist(),
        "scaledFeatures": scaled.tolist(),
        "inertia": float(kmeans.inertia_),
        "silhouetteScore": sil,
        "iterations": int(kmeans.n_iter_),
        "scalerParams": {
            "recencyMedian": float(scaler.center_[0]),
            "recencyIqr": float(scaler.scale_[0]),
            "logFreqMedian": float(scaler.center_[1]),
            "logFreqIqr": float(scaler.scale_[1]),
            "logMonetaryMedian": float(scaler.center_[2]),
            "logMonetaryIqr": float(scaler.scale_[2]),
        },
    }
