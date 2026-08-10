package com.attendai.app;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.graphics.Bitmap;

import org.tensorflow.lite.Interpreter;

import java.io.FileInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.MappedByteBuffer;
import java.nio.channels.FileChannel;

public class EmbeddingHelper {
    
    private Interpreter tflite;
    private static final int INPUT_IMAGE_SIZE = 112; 
    private static final int EMBEDDING_SIZE = 192; 
    
    public EmbeddingHelper(Context context) {
        loadModel(context, "mobile_face_net.tflite");
    }

    private void loadModel(Context context, String modelName) {
        try {
            MappedByteBuffer tfliteModel = loadModelFile(context, modelName);
            Interpreter.Options options = new Interpreter.Options();
            tflite = new Interpreter(tfliteModel, options);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private MappedByteBuffer loadModelFile(Context context, String modelName) throws IOException {
        AssetFileDescriptor fileDescriptor = context.getAssets().openFd(modelName);
        FileInputStream inputStream = new FileInputStream(fileDescriptor.getFileDescriptor());
        FileChannel fileChannel = inputStream.getChannel();
        long startOffset = fileDescriptor.getStartOffset();
        long declaredLength = fileDescriptor.getDeclaredLength();
        return fileChannel.map(FileChannel.MapMode.READ_ONLY, startOffset, declaredLength);
    }

    private ByteBuffer preprocessBitmap(Bitmap bitmap) {
        Bitmap resizedBitmap = Bitmap.createScaledBitmap(bitmap, INPUT_IMAGE_SIZE, INPUT_IMAGE_SIZE, true);

        // 1 * 112 * 112 * 3 (RGB) * 4 bytes per float
        ByteBuffer byteBuffer = ByteBuffer.allocateDirect(1 * INPUT_IMAGE_SIZE * INPUT_IMAGE_SIZE * 3 * 4);
        byteBuffer.order(ByteOrder.nativeOrder());
        FloatBuffer floatBuffer = byteBuffer.asFloatBuffer();

        int[] intValues = new int[INPUT_IMAGE_SIZE * INPUT_IMAGE_SIZE];
        resizedBitmap.getPixels(intValues, 0, resizedBitmap.getWidth(), 0, 0, resizedBitmap.getWidth(), resizedBitmap.getHeight());

        int pixel = 0;
        for (int i = 0; i < INPUT_IMAGE_SIZE; ++i) {
            for (int j = 0; j < INPUT_IMAGE_SIZE; ++j) {
                final int val = intValues[pixel++];
                // Normalize to [-1, 1] range
                float r = (((val >> 16) & 0xFF) - 127.5f) / 127.5f;
                float g = (((val >> 8) & 0xFF) - 127.5f) / 127.5f;
                float b = ((val & 0xFF) - 127.5f) / 127.5f;
                floatBuffer.put(r);
                floatBuffer.put(g);
                floatBuffer.put(b);
            }
        }
        return byteBuffer;
    }

    /**
     * Accepts a processed Bitmap and generates the embedding vector.
     *
     * @param bitmap Bitmap containing the cropped face.
     * @return float array representing the face embedding vector.
     */
    public float[] generateEmbedding(Bitmap bitmap) {
        float[] embedding = new float[EMBEDDING_SIZE];
        
        if (tflite == null) {
            return embedding;
        }

        ByteBuffer inputBuffer = preprocessBitmap(bitmap);
        float[][] outputBuffer = new float[1][EMBEDDING_SIZE];
        
        tflite.run(inputBuffer, outputBuffer);
        
        return outputBuffer[0];
    }
    
    // Testing API
    public boolean isModelLoaded() {
        return tflite != null;
    }

    // Testing API
    public int getEmbeddingSize() {
        return EMBEDDING_SIZE;
    }

    public void close() {
        if (tflite != null) {
            tflite.close();
            tflite = null;
        }
    }
}
