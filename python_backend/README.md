# CustomerInsight — Python Scikit-learn Backend Service

Layanan microservice opsional ini menjalankan model penelitian secara langsung menggunakan **Scikit-learn** (`RobustScaler` + `KMeans(n_clusters=3, random_state=42, n_init=20)`).

## Menjalankan Secara Lokal / Server Terpisah

```bash
cd python_backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

## Menghubungkan ke Aplikasi Node/Express

Setel environment variable pada server Express:

```env
PYTHON_ML_API_URL=http://localhost:8000
```

Ketika `PYTHON_ML_API_URL` aktif dan merespons `/health`, endpoint `/api/ml/segment` akan meneruskan matriks RFM ke layanan Python Scikit-learn ini secara otomatis. Jika layanan Python tidak aktif, aplikasi menggunakan engine matematis TypeScript yang mengikuti langkah algoritma yang sama tanpa mengklaim telah menjalankan model Python.
