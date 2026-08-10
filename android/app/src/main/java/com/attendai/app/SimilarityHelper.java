package com.attendai.app;

public class SimilarityHelper {

    /**
     * Calculates the Cosine Similarity between two embedding vectors.
     * Value ranges from -1.0 to 1.0. Higher is more similar.
     *
     * @param embedding1 The first embedding vector.
     * @param embedding2 The second embedding vector.
     * @return The cosine similarity score.
     */
    public static float cosineSimilarity(float[] embedding1, float[] embedding2) {
        if (embedding1 == null || embedding2 == null || embedding1.length != embedding2.length) {
            return 0.0f;
        }
        
        float dotProduct = 0.0f;
        float norm1 = 0.0f;
        float norm2 = 0.0f;

        for (int i = 0; i < embedding1.length; i++) {
            dotProduct += embedding1[i] * embedding2[i];
            norm1 += Math.pow(embedding1[i], 2);
            norm2 += Math.pow(embedding2[i], 2);
        }

        if (norm1 == 0.0f || norm2 == 0.0f) {
            return 0.0f;
        }

        return (float) (dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2)));
    }

    /**
     * Calculates the Euclidean Distance between two embedding vectors.
     * Lower distance means more similar.
     *
     * @param embedding1 The first embedding vector.
     * @param embedding2 The second embedding vector.
     * @return The euclidean distance score.
     */
    public static float euclideanDistance(float[] embedding1, float[] embedding2) {
        if (embedding1 == null || embedding2 == null || embedding1.length != embedding2.length) {
            return Float.MAX_VALUE;
        }
        
        float sum = 0.0f;
        for (int i = 0; i < embedding1.length; i++) {
            sum += Math.pow(embedding1[i] - embedding2[i], 2);
        }

        return (float) Math.sqrt(sum);
    }
}
