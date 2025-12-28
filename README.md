# BlindHelper

An accessible mobile app designed for visually impaired users to scan and identify text and objects using AI.

## Features

### 📝 Text Scanning
- Capture images of text (documents, signs, labels, etc.)
- OCR powered by Tesseract.js
- Image cropping and rotation tools
- Text-to-speech output
- Works completely offline

### 👁️ Items Scanning
- Point and capture photos of objects
- Automatic object recognition using COCO-SSD AI model
- Instant audio feedback of detected items
- Photo preview during analysis
- No manual confirmation needed - fully automatic

## Getting Started

### Prerequisites

- **Node.js** v18 or higher
- **Expo CLI** (installed globally)
- **Android/iOS device** or emulator with Expo Go app

### Installation

1. **Clone or navigate to the project:**
   ```bash
   cd "c:\Users\pc\Desktop\Dev mobile project\BlindReader"
   ```

2. **Install frontend dependencies:**
   ```bash
   npm install
   ```

3. **Install backend dependencies:**
   ```bash
   cd backend
   npm install
   cd ..
   ```

### Running the App

1. **Start the backend server:**
   ```bash
   cd backend
   npm start
   ```
   Backend runs on http://localhost:3001

2. **Start the Expo app (in a new terminal):**
   ```bash
   npm start
   ```

3. **Connect your device:**
   - Scan the QR code with Expo Go app (Android)
   - Or use Camera app on iOS to scan the QR code

## How to Use

### First Time Setup
1. Open the app and grant camera permissions
2. Grant microphone permissions for speech output
3. The app is now ready to use!

### Text Scanning
1. Tap **"Scan"** on the home screen
2. Select **"Text Scanning"**
3. Point your camera at text
4. Tap the large capture button
5. The photo appears with editing tools
6. Use **crop** and **rotate** if needed
7. Tap **"Scan Text"** button
8. Listen as the app reads the text aloud

### Items Scanning
1. Tap **"Scan"** on the home screen
2. Select **"Items Scanning"**  
3. Point your camera at objects
4. Tap **"Capture & Identify"** button
5. The photo is captured and shown
6. Processing happens automatically
7. Listen for the item description
8. No alerts - just audio feedback!

## Accessibility Features

- **Full screen reader support** - All buttons have proper labels
- **High contrast mode** available in settings
- **Adjustable font sizes** for UI elements
- **Dyslexia-friendly font** option
- **Customizable speech rate** for text-to-speech
- **Haptic feedback** on all interactions
- **Large, easy-to-find buttons**
- **Hands-free operation** for items scanning

## Backend Configuration

The backend runs locally and requires no configuration. All AI processing happens on your computer.

### Backend Endpoints

- `POST /ocr` - Text recognition from images
- `POST /recognize-object` - Object detection from images
- `GET /scans` - Retrieve scan history
- `POST /scans` - Save a scan
- `DELETE /scans/:id` - Delete a scan

## Technology Stack

### Frontend
- **React Native** with Expo
- **TypeScript**
- **Expo Router** for navigation
- **Expo Camera** for image capture
- **Expo Speech** for text-to-speech
- **Expo Haptics** for tactile feedback
- **React Native Safe Area Context**

### Backend
- **Node.js** with Express
- **Tesseract.js** for OCR (text recognition)
- **TensorFlow.js** with COCO-SSD for object detection
- **Sharp** for image processing
- **Jimp** for image manipulation

### AI Models
- **Tesseract OCR** - Text extraction from images
- **COCO-SSD** - Object detection (recognizes 90 common objects)

## Tips for Best Results

### Text Scanning
- Ensure good lighting
- Hold camera steady
- Capture text straight-on (not at an angle)
- Use the crop tool to focus on specific text
- Works best with printed text

### Items Scanning
- Get close to objects (1-3 feet away)
- Ensure object fills most of the frame
- Use good lighting
- Capture from a clear angle
- Works best with common household items
- Model recognizes: person, bicycle, car, motorcycle, airplane, bus, train, truck, boat, traffic light, fire hydrant, stop sign, parking meter, bench, bird, cat, dog, horse, sheep, cow, elephant, bear, zebra, giraffe, backpack, umbrella, handbag, tie, suitcase, frisbee, skis, snowboard, sports ball, kite, baseball bat, baseball glove, skateboard, surfboard, tennis racket, bottle, wine glass, cup, fork, knife, spoon, bowl, banana, apple, sandwich, orange, broccoli, carrot, hot dog, pizza, donut, cake, chair, couch, potted plant, bed, dining table, toilet, tv, laptop, mouse, remote, keyboard, cell phone, microwave, oven, toaster, sink, refrigerator, book, clock, vase, scissors, teddy bear, hair drier, toothbrush

## Offline Capability

This app works **completely offline**! All AI processing happens locally:
- Text recognition runs in the backend on your computer
- Object detection uses local TensorFlow.js model
- No internet connection required after initial setup

## Troubleshooting

### "No objects detected"
- Move closer to the object
- Improve lighting
- Try a different angle
- Ensure object is clearly visible
- Check if object is in the supported list above

### "OCR unavailable"
- Run `npm install` in the backend folder
- Restart the backend server

### Backend connection errors
- Check that backend is running on port 3001
- If using a phone, update backend URL in app settings to your computer's IP
- Run `ipconfig` (Windows) or `ifconfig` (Mac/Linux) to find your IP
- Use format: `http://192.168.x.x:3001`

### Accuracy issues
- AI models have limitations and can make mistakes
- Ensure good lighting and clear view of object
- Get closer to the object
- Try different angles
- COCO-SSD works best with common objects

## Project Structure

```
BlindReader/
├── app/                    # Expo Router pages
├── src/
│   ├── features/          # Feature modules
│   │   ├── home/         # Home screen
│   │   └── scanner/      # Scanning features
│   ├── services/         # API services
│   ├── contexts/         # React contexts
│   └── ui/              # UI components & theme
├── backend/
│   ├── server.js         # Express server
│   ├── ocrWorker.js      # Tesseract OCR worker
│   ├── objectRecognitionWorker.js  # COCO-SSD worker
│   └── data/            # Scan storage
└── README.md            # This file
```

## Performance

- **Text scanning**: ~2-5 seconds depending on image size
- **Object detection**: ~1-3 seconds
- **Fully local processing** - no cloud delays
- **Privacy-friendly** - all data stays on your device

## License

This project is for educational and accessibility purposes.

## Support

For issues or questions:
- Check backend logs for errors
- Verify frontend Expo console for warnings
- Ensure all dependencies are installed
- Restart both backend and frontend servers
