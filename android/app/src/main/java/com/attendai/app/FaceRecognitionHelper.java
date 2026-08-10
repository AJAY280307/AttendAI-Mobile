package com.attendai.app;

import android.graphics.Bitmap;
import android.graphics.Rect;

public class FaceRecognitionHelper {

    // Expected input size for typical face recognition embedding models (e.g. MobileFaceNet is 112x112)
    private static final int MODEL_INPUT_SIZE = 112; 

    /**
     * Crops the detected face using ML Kit bounding box and resizes it for the embedding model.
     *
     * @param originalImage The original full image Bitmap.
     * @param boundingBox   The bounding box of the detected face from ML Kit.
     * @return A cropped and resized Bitmap ready for embedding generation.
     */
    public static Bitmap processFaceImage(Bitmap originalImage, Rect boundingBox) {
        // Ensure bounding box is within the image bounds
        int left = Math.max(0, boundingBox.left);
        int top = Math.max(0, boundingBox.top);
        int width = Math.min(originalImage.getWidth() - left, boundingBox.width());
        int height = Math.min(originalImage.getHeight() - top, boundingBox.height());

        // Crop the face from the original image
        Bitmap croppedFace = Bitmap.createBitmap(originalImage, left, top, width, height);

        // Resize the cropped face to the required embedding model input size
        return Bitmap.createScaledBitmap(croppedFace, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE, true);
    }
}
