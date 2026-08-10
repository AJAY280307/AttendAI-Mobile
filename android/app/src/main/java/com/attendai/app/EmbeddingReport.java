package com.attendai.app;

public class EmbeddingReport {
    public boolean modelLoaded;
    public int embeddingSize;
    public long inferenceTimeMs;
    public float cosineSimilarity;
    public String status;

    public EmbeddingReport() {
        this.status = "Initialized";
    }

    @Override
    public String toString() {
        return "MODEL LOADED : " + String.valueOf(modelLoaded).toUpperCase() + "\n" +
               "Embedding Length : " + embeddingSize + "\n" +
               "Inference Time : " + inferenceTimeMs + " ms\n" +
               "Cosine Similarity : " + cosineSimilarity + "\n" +
               "Status : " + status;
    }
}
