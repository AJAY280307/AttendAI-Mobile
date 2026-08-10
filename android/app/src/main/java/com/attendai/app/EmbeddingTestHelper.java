package com.attendai.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Log;

import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;

public class EmbeddingTestHelper {
    
    private static final String TAG = "EmbeddingTestHelper";
    private Context context;
    private EmbeddingHelper embeddingHelper;

    public EmbeddingTestHelper(Context context) {
        this.context = context;
        this.embeddingHelper = new EmbeddingHelper(context);
    }

    private Bitmap loadBitmapFromAsset(String filename) {
        try {
            InputStream is = context.getAssets().open(filename);
            return BitmapFactory.decodeStream(is);
        } catch (IOException e) {
            // Expected gracefully if not found
            return null;
        }
    }

    public void runFullTest() {
        Log.d(TAG, "-------------------------------------");
        
        boolean modelLoaded = embeddingHelper.isModelLoaded();
        Log.d(TAG, "MODEL LOADED : " + (modelLoaded ? "TRUE" : "FALSE"));
        if (!modelLoaded) {
            Log.d(TAG, "Overall PASS / FAIL : FAIL (Model not loaded)");
            Log.d(TAG, "-------------------------------------");
            return;
        }

        int embeddingSize = embeddingHelper.getEmbeddingSize();
        Log.d(TAG, "Embedding Length : " + embeddingSize);

        Bitmap sample1 = loadBitmapFromAsset("sample_face.jpg");
        if (sample1 == null) {
            Log.d(TAG, "MISSING sample_face.jpg");
            Log.d(TAG, "Overall PASS / FAIL : FAIL (Missing test image 1)");
            Log.d(TAG, "-------------------------------------");
            return;
        }

        // Generate embedding
        long startTime = System.currentTimeMillis();
        float[] embedding1 = embeddingHelper.generateEmbedding(sample1);
        long inferenceTime = System.currentTimeMillis() - startTime;
        
        Log.d(TAG, "Inference Time : " + inferenceTime + " ms");
        Log.d(TAG, "First 10 embedding values : " + Arrays.toString(Arrays.copyOfRange(embedding1, 0, Math.min(10, embedding1.length))));

        float[] embedding1_repeat = embeddingHelper.generateEmbedding(sample1);
        float similaritySame = SimilarityHelper.cosineSimilarity(embedding1, embedding1_repeat);
        Log.d(TAG, "Cosine Similarity (Same Image) : " + similaritySame);

        Bitmap sample2 = loadBitmapFromAsset("sample_face_2.jpg");
        if (sample2 == null) {
            Log.d(TAG, "MISSING sample_face_2.jpg");
            Log.d(TAG, "Overall PASS / FAIL : FAIL (Missing test image 2)");
            Log.d(TAG, "-------------------------------------");
            return;
        }

        float[] embedding2 = embeddingHelper.generateEmbedding(sample2);
        float similarityDiff = SimilarityHelper.cosineSimilarity(embedding1, embedding2);
        
        Log.d(TAG, "Cosine Similarity (Different Image) : " + similarityDiff);

        boolean pass = (similaritySame > 0.9f) && (similarityDiff < 0.8f);
        Log.d(TAG, "Overall PASS / FAIL : " + (pass ? "PASS" : "FAIL"));
        Log.d(TAG, "-------------------------------------");
    }

    public EmbeddingReport getReport() {
        EmbeddingReport report = new EmbeddingReport();
        report.modelLoaded = embeddingHelper.isModelLoaded();
        report.embeddingSize = embeddingHelper.getEmbeddingSize();

        Bitmap sample1 = loadBitmapFromAsset("sample_face.jpg");
        if (sample1 != null) {
            long startTime = System.currentTimeMillis();
            float[] e1 = embeddingHelper.generateEmbedding(sample1);
            report.inferenceTimeMs = System.currentTimeMillis() - startTime;
            
            float[] e2 = embeddingHelper.generateEmbedding(sample1);
            report.cosineSimilarity = SimilarityHelper.cosineSimilarity(e1, e2);
            report.status = "Test Completed Successfully";
        } else {
            report.status = "Waiting for test images";
        }
        return report;
    }
}
