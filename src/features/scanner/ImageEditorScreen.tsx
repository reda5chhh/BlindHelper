import Slider from '@react-native-community/slider';
import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import * as ImageManipulator from 'expo-image-manipulator';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    GestureResponderHandlers,
    Image,
    PanResponder,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColorScheme } from '@/components/useColorScheme';
import { getFontSizeScale, useAccessibility } from '@/src/contexts/AccessibilityContext';
import { useScan } from '@/src/contexts/ScanContext';
import { createScan } from '@/src/services/backendService';
import { recognizeObjectsFromImage } from '@/src/services/objectRecognitionService';
import { recognizeTextFromImage } from '@/src/services/ocrService';
import { enqueueScan } from '@/src/services/uploadQueueService';
import { getPalette } from '@/src/ui/theme';

const CORNER_SIZE = 36;
const EDGE_SIZE = 28;
const MIN_CROP_SIZE = 60;

type CropBox = { x: number; y: number; width: number; height: number };

type AspectRatio = {
    name: string;
    icon: string;
    ratio: number | null; // null = free
};

const ASPECT_RATIOS: AspectRatio[] = [
    { name: 'Free', icon: '🔓', ratio: null },
    { name: '1:1', icon: '⬜', ratio: 1 },
    { name: '4:3', icon: '📷', ratio: 4 / 3 },
    { name: '3:4', icon: '📱', ratio: 3 / 4 },
    { name: '16:9', icon: '🖥️', ratio: 16 / 9 },
    { name: 'A4', icon: '📄', ratio: 210 / 297 }, // A4 portrait
];

export default function ImageEditorScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{ uri: string; scanType?: string }>();
    const imageUri = params.uri ? decodeURIComponent(params.uri) : '';
    const scanType = (params.scanType as 'text' | 'items') || 'text';

    const { settings } = useAccessibility();
    const { setScan } = useScan();
    const colorScheme = useColorScheme() ?? 'light';
    const palette = getPalette({ colorScheme, highContrast: settings.highContrast });
    const fontScale = getFontSizeScale(settings.fontSize);

    const [rotation, setRotation] = useState(0);
    const [isCropMode, setIsCropMode] = useState(false);
    const [cropBox, setCropBox] = useState<CropBox | null>(null);
    const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
    const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
    const [isProcessing, setIsProcessing] = useState(false);
    const [activeHandle, setActiveHandle] = useState<string | null>(null);
    const [selectedAspectRatio, setSelectedAspectRatio] = useState<number>(0); // Index into ASPECT_RATIOS

    // Animation for crop handles
    const pulseAnim = useRef(new Animated.Value(1)).current;

    const cropBoxRef = useRef<CropBox | null>(null);
    const startBoxRef = useRef<CropBox>({ x: 0, y: 0, width: 0, height: 0 });
    const containerSizeRef = useRef({ width: 0, height: 0 });

    // Calculate displayed image bounds within container
    const imageBounds = useMemo(() => {
        if (!containerSize.width || !imageSize.width) {
            return { offsetX: 0, offsetY: 0, displayedWidth: 0, displayedHeight: 0 };
        }
        const containerAspect = containerSize.width / containerSize.height;
        const imageAspect = imageSize.width / imageSize.height;

        let displayedWidth: number, displayedHeight: number, offsetX: number, offsetY: number;

        if (imageAspect > containerAspect) {
            displayedWidth = containerSize.width;
            displayedHeight = containerSize.width / imageAspect;
            offsetX = 0;
            offsetY = (containerSize.height - displayedHeight) / 2;
        } else {
            displayedHeight = containerSize.height;
            displayedWidth = containerSize.height * imageAspect;
            offsetX = (containerSize.width - displayedWidth) / 2;
            offsetY = 0;
        }

        return { offsetX, offsetY, displayedWidth, displayedHeight };
    }, [containerSize, imageSize]);

    // Keep refs in sync
    useEffect(() => { cropBoxRef.current = cropBox; }, [cropBox]);
    useEffect(() => { containerSizeRef.current = containerSize; }, [containerSize]);

    // Pulse animation for active crop mode
    useEffect(() => {
        if (isCropMode) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, { toValue: 1.1, duration: 800, useNativeDriver: true }),
                    Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
                ])
            ).start();
        } else {
            pulseAnim.setValue(1);
        }
    }, [isCropMode, pulseAnim]);

    useEffect(() => {
        if (imageUri) {
            Image.getSize(imageUri, (w, h) => setImageSize({ width: w, height: h }));
        }
    }, [imageUri]);

    // Auto-process items scanning (skip editor, go straight to recognition)
    useEffect(() => {
        if (scanType === 'items' && imageUri && !isProcessing) {
            handleProcessRecognition();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scanType, imageUri]); // Only run when scanType or imageUri changes

    const speakFeedback = useCallback((msg: string) => {
        Speech.stop();
        Speech.speak(msg, { language: 'en-US', rate: Math.min(Math.max(settings.speakRate, 0.5), 2.0) });
    }, [settings.speakRate]);

    const onRotationChange = useCallback((value: number) => setRotation(Math.round(value)), []);
    const handleResetRotation = useCallback(() => {
        setRotation(0);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, []);

    // Initialize crop box with aspect ratio constraint
    const initializeCropBox = useCallback((aspectRatioIndex: number) => {
        const { offsetX, offsetY, displayedWidth, displayedHeight } = imageBounds;
        if (displayedWidth <= 0 || displayedHeight <= 0) return;

        const ratio = ASPECT_RATIOS[aspectRatioIndex]?.ratio;
        const margin = 0.05;
        const maxWidth = displayedWidth * (1 - margin * 2);
        const maxHeight = displayedHeight * (1 - margin * 2);

        let cropWidth: number, cropHeight: number;

        if (ratio === null) {
            // Free aspect ratio - use full available space
            cropWidth = maxWidth;
            cropHeight = maxHeight;
        } else {
            // Constrain to aspect ratio
            if (maxWidth / maxHeight > ratio) {
                cropHeight = maxHeight;
                cropWidth = cropHeight * ratio;
            } else {
                cropWidth = maxWidth;
                cropHeight = cropWidth / ratio;
            }
        }

        setCropBox({
            x: offsetX + (displayedWidth - cropWidth) / 2,
            y: offsetY + (displayedHeight - cropHeight) / 2,
            width: cropWidth,
            height: cropHeight,
        });
    }, [imageBounds]);

    const handleToggleCrop = useCallback(() => {
        if (isCropMode) {
            setIsCropMode(false);
            setCropBox(null);
        } else {
            setIsCropMode(true);
            initializeCropBox(selectedAspectRatio);
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        speakFeedback(!isCropMode ? 'Crop mode on.' : 'Crop off');
    }, [isCropMode, initializeCropBox, selectedAspectRatio, speakFeedback]);

    const handleAspectRatioChange = useCallback((index: number) => {
        setSelectedAspectRatio(index);
        if (isCropMode) {
            initializeCropBox(index);
        }
        Haptics.selectionAsync();
        speakFeedback(`Aspect ratio: ${ASPECT_RATIOS[index].name}`);
    }, [isCropMode, initializeCropBox, speakFeedback]);

    const handleClearCrop = useCallback(() => {
        setCropBox(null);
        setIsCropMode(false);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, []);

    const handleRetake = useCallback(() => {
        if (imageUri) FileSystem.deleteAsync(imageUri, { idempotent: true }).catch(() => { });
        router.back();
    }, [imageUri, router]);

    // Calculate crop dimensions as percentage of image
    const cropDimensions = useMemo(() => {
        if (!cropBox || !imageBounds.displayedWidth) return null;
        const scale = imageSize.width / imageBounds.displayedWidth;
        const adjustedX = cropBox.x - imageBounds.offsetX;
        const adjustedY = cropBox.y - imageBounds.offsetY;
        return {
            widthPx: Math.round(cropBox.width * scale),
            heightPx: Math.round(cropBox.height * scale),
            widthPercent: Math.round((cropBox.width / imageBounds.displayedWidth) * 100),
            heightPercent: Math.round((cropBox.height / imageBounds.displayedHeight) * 100),
        };
    }, [cropBox, imageBounds, imageSize]);

    // Handle types: corners (tl, tr, bl, br), edges (t, b, l, r), center (move)
    const createPanResponder = useCallback((handleType: string): GestureResponderHandlers => {
        return PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderGrant: () => {
                if (cropBoxRef.current) {
                    startBoxRef.current = { ...cropBoxRef.current };
                }
                setActiveHandle(handleType);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            },
            onPanResponderMove: (_, { dx, dy }) => {
                const start = startBoxRef.current;
                const bounds = imageBounds;
                if (!start.width || !bounds.displayedWidth) return;

                const ratio = ASPECT_RATIOS[selectedAspectRatio]?.ratio;
                let x = start.x, y = start.y, w = start.width, h = start.height;

                // Constrain to image bounds
                const minX = bounds.offsetX;
                const minY = bounds.offsetY;
                const maxX = bounds.offsetX + bounds.displayedWidth;
                const maxY = bounds.offsetY + bounds.displayedHeight;

                // Corners with aspect ratio support
                if (handleType === 'tl') {
                    if (ratio) {
                        const delta = Math.min(dx, dy * ratio);
                        x = Math.max(minX, Math.min(start.x + delta, start.x + start.width - MIN_CROP_SIZE));
                        w = start.x + start.width - x;
                        h = w / ratio;
                        y = start.y + start.height - h;
                    } else {
                        x = Math.max(minX, Math.min(start.x + dx, start.x + start.width - MIN_CROP_SIZE));
                        y = Math.max(minY, Math.min(start.y + dy, start.y + start.height - MIN_CROP_SIZE));
                        w = start.x + start.width - x;
                        h = start.y + start.height - y;
                    }
                } else if (handleType === 'tr') {
                    if (ratio) {
                        const delta = Math.max(dx, -dy * ratio);
                        w = Math.max(MIN_CROP_SIZE, Math.min(start.width + delta, maxX - start.x));
                        h = w / ratio;
                        y = start.y + start.height - h;
                    } else {
                        y = Math.max(minY, Math.min(start.y + dy, start.y + start.height - MIN_CROP_SIZE));
                        w = Math.max(MIN_CROP_SIZE, Math.min(start.width + dx, maxX - start.x));
                        h = start.y + start.height - y;
                    }
                } else if (handleType === 'bl') {
                    if (ratio) {
                        const delta = Math.min(-dx, dy / ratio);
                        h = Math.max(MIN_CROP_SIZE / ratio, Math.min(start.height + delta * ratio, maxY - start.y));
                        w = h * ratio;
                        x = start.x + start.width - w;
                    } else {
                        x = Math.max(minX, Math.min(start.x + dx, start.x + start.width - MIN_CROP_SIZE));
                        w = start.x + start.width - x;
                        h = Math.max(MIN_CROP_SIZE, Math.min(start.height + dy, maxY - start.y));
                    }
                } else if (handleType === 'br') {
                    if (ratio) {
                        const delta = Math.max(dx, dy * ratio);
                        w = Math.max(MIN_CROP_SIZE, Math.min(start.width + delta, maxX - start.x));
                        h = w / ratio;
                    } else {
                        w = Math.max(MIN_CROP_SIZE, Math.min(start.width + dx, maxX - start.x));
                        h = Math.max(MIN_CROP_SIZE, Math.min(start.height + dy, maxY - start.y));
                    }
                }
                // Edges (only available in free mode)
                else if (handleType === 't' && !ratio) {
                    y = Math.max(minY, Math.min(start.y + dy, start.y + start.height - MIN_CROP_SIZE));
                    h = start.y + start.height - y;
                } else if (handleType === 'b' && !ratio) {
                    h = Math.max(MIN_CROP_SIZE, Math.min(start.height + dy, maxY - start.y));
                } else if (handleType === 'l' && !ratio) {
                    x = Math.max(minX, Math.min(start.x + dx, start.x + start.width - MIN_CROP_SIZE));
                    w = start.x + start.width - x;
                } else if (handleType === 'r' && !ratio) {
                    w = Math.max(MIN_CROP_SIZE, Math.min(start.width + dx, maxX - start.x));
                }
                // Move entire box
                else if (handleType === 'move') {
                    x = Math.max(minX, Math.min(start.x + dx, maxX - start.width));
                    y = Math.max(minY, Math.min(start.y + dy, maxY - start.height));
                }

                // Final bounds check
                if (x < minX) x = minX;
                if (y < minY) y = minY;
                if (x + w > maxX) w = maxX - x;
                if (y + h > maxY) h = maxY - y;

                setCropBox({ x, y, width: w, height: h });
            },
            onPanResponderRelease: () => setActiveHandle(null),
        }).panHandlers;
    }, [imageBounds, selectedAspectRatio]);

    // Memoize pan handlers
    const handlers = useMemo(() => ({
        tl: createPanResponder('tl'),
        tr: createPanResponder('tr'),
        bl: createPanResponder('bl'),
        br: createPanResponder('br'),
        t: createPanResponder('t'),
        b: createPanResponder('b'),
        l: createPanResponder('l'),
        r: createPanResponder('r'),
        move: createPanResponder('move'),
    }), [createPanResponder]);

    // OCR Text Scanning
    const handleProcessOCR = useCallback(async () => {
        if (isProcessing || !imageUri) return;
        setIsProcessing(true);
        speakFeedback('Processing image.');

        try {
            const actions: ImageManipulator.Action[] = [];

            if (cropBox && imageBounds.displayedWidth > 0 && imageSize.width > 0) {
                const scale = imageSize.width / imageBounds.displayedWidth;
                const adjustedX = cropBox.x - imageBounds.offsetX;
                const adjustedY = cropBox.y - imageBounds.offsetY;

                const cropOriginX = Math.round(Math.max(0, Math.min(adjustedX * scale, imageSize.width - 100)));
                const cropOriginY = Math.round(Math.max(0, Math.min(adjustedY * scale, imageSize.height - 100)));
                const cropWidth = Math.round(Math.max(100, Math.min(cropBox.width * scale, imageSize.width - cropOriginX)));
                const cropHeight = Math.round(Math.max(100, Math.min(cropBox.height * scale, imageSize.height - cropOriginY)));

                actions.push({
                    crop: {
                        originX: cropOriginX,
                        originY: cropOriginY,
                        width: cropWidth,
                        height: cropHeight,
                    }
                });
            }

            if (rotation !== 0) actions.push({ rotate: rotation });
            actions.push({ resize: { width: settings.imageResizeMax, height: settings.imageResizeMax } });

            const result = await ImageManipulator.manipulateAsync(imageUri, actions, {
                compress: 1.0,
                format: ImageManipulator.SaveFormat.JPEG,
            });

            speakFeedback('Recognizing text.');
            const ocr = await recognizeTextFromImage(result.uri, settings.voiceLanguage);

            if (!ocr.text && !ocr.rawText) {
                speakFeedback('No text found.');
                Alert.alert('No Text', 'Could not find text in the image.');
                return;
            }

            const payload = { text: ocr.text, rawText: ocr.rawText, blocks: ocr.blocks, createdAt: Date.now() };
            setScan(payload);
            void createScan(payload).catch(() => enqueueScan(payload));
            speakFeedback('Text found.');

            await FileSystem.deleteAsync(imageUri, { idempotent: true }).catch(() => { });
            await FileSystem.deleteAsync(result.uri, { idempotent: true }).catch(() => { });
            router.replace('/player');
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            Alert.alert('Error', msg);
            speakFeedback('Error: ' + msg);
        } finally {
            setIsProcessing(false);
        }
    }, [imageUri, isProcessing, rotation, cropBox, imageBounds, imageSize, settings, setScan, router, speakFeedback]);

    // Object Recognition
    const handleProcessRecognition = useCallback(async () => {
        if (isProcessing || !imageUri) return;
        setIsProcessing(true);
        speakFeedback('Processing image.');

        try {
            const actions: ImageManipulator.Action[] = [];

            if (cropBox && imageBounds.displayedWidth > 0 && imageSize.width > 0) {
                const scale = imageSize.width / imageBounds.displayedWidth;
                const adjustedX = cropBox.x - imageBounds.offsetX;
                const adjustedY = cropBox.y - imageBounds.offsetY;

                const cropOriginX = Math.round(Math.max(0, Math.min(adjustedX * scale, imageSize.width - 100)));
                const cropOriginY = Math.round(Math.max(0, Math.min(adjustedY * scale, imageSize.height - 100)));
                const cropWidth = Math.round(Math.max(100, Math.min(cropBox.width * scale, imageSize.width - cropOriginX)));
                const cropHeight = Math.round(Math.max(100, Math.min(cropBox.height * scale, imageSize.height - cropOriginY)));

                actions.push({
                    crop: {
                        originX: cropOriginX,
                        originY: cropOriginY,
                        width: cropWidth,
                        height: cropHeight,
                    }
                });
            }

            if (rotation !== 0) actions.push({ rotate: rotation });
            actions.push({ resize: { width: settings.imageResizeMax, height: settings.imageResizeMax } });

            const result = await ImageManipulator.manipulateAsync(imageUri, actions, {
                compress: 1.0,
                format: ImageManipulator.SaveFormat.JPEG,
            });

            speakFeedback('Identifying objects.');
            const recognition = await recognizeObjectsFromImage(result.uri);

            if (!recognition.objects || recognition.objects.length === 0) {
                speakFeedback('No objects detected.');
                Alert.alert('No Objects Detected', recognition.description || 'Could not identify any objects in the image. Try getting closer or improving lighting.');
                return;
            }

            // Create a payload with object recognition results
            const payload = {
                objects: recognition.objects,
                primaryObject: recognition.primaryObject || '',
                description: recognition.description,
                text: recognition.description, // Legacy compatibility
                rawText: recognition.description, // Legacy compatibility
                blocks: [],
                createdAt: Date.now()
            };

            setScan(payload);
            void createScan(payload).catch(() => enqueueScan(payload));
            speakFeedback(recognition.description);

            await FileSystem.deleteAsync(imageUri, { idempotent: true }).catch(() => { });
            await FileSystem.deleteAsync(result.uri, { idempotent: true }).catch(() => { });
            router.replace('/player');
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            Alert.alert('Error', msg);
            speakFeedback('Error: ' + msg);
        } finally {
            setIsProcessing(false);
        }
    }, [imageUri, isProcessing, rotation, cropBox, imageBounds, imageSize, settings, setScan, router, speakFeedback]);

    if (!imageUri) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: palette.background }]}>
                <Text style={{ color: palette.text, fontSize: 16 }}>No image</Text>
                <Pressable onPress={() => router.back()} style={[styles.btn, { backgroundColor: palette.primary, marginTop: 20 }]}>
                    <Text style={{ color: '#FFF', fontWeight: '700' }}>Go Back</Text>
                </Pressable>
            </SafeAreaView>
        );
    }

    const isLockedRatio = ASPECT_RATIOS[selectedAspectRatio]?.ratio !== null;

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: palette.background }]}>
            {/* Image Preview */}
            <View
                style={styles.imageContainer}
                onLayout={(e) => setContainerSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
            >
                <Image source={{ uri: imageUri }} style={[styles.image, { transform: [{ rotate: `${rotation}deg` }] }]} resizeMode="contain" />

                {cropBox && (
                    <>
                        {/* Dark overlays */}
                        <View style={[styles.overlay, { top: 0, left: 0, right: 0, height: cropBox.y }]} />
                        <View style={[styles.overlay, { top: cropBox.y, left: 0, width: cropBox.x, height: cropBox.height }]} />
                        <View style={[styles.overlay, { top: cropBox.y, left: cropBox.x + cropBox.width, right: 0, height: cropBox.height }]} />
                        <View style={[styles.overlay, { top: cropBox.y + cropBox.height, left: 0, right: 0, bottom: 0 }]} />

                        {/* Crop border with glow effect */}
                        <View style={[styles.cropBorder, styles.cropGlow, { left: cropBox.x - 2, top: cropBox.y - 2, width: cropBox.width + 4, height: cropBox.height + 4 }]} />
                        <View style={[styles.cropBorder, { left: cropBox.x, top: cropBox.y, width: cropBox.width, height: cropBox.height, borderColor: palette.primary }]} />

                        {/* Grid lines (rule of thirds) */}
                        <View style={[styles.gridLine, { left: cropBox.x + cropBox.width / 3, top: cropBox.y, width: 1, height: cropBox.height }]} />
                        <View style={[styles.gridLine, { left: cropBox.x + (cropBox.width * 2) / 3, top: cropBox.y, width: 1, height: cropBox.height }]} />
                        <View style={[styles.gridLine, { left: cropBox.x, top: cropBox.y + cropBox.height / 3, width: cropBox.width, height: 1 }]} />
                        <View style={[styles.gridLine, { left: cropBox.x, top: cropBox.y + (cropBox.height * 2) / 3, width: cropBox.width, height: 1 }]} />

                        {/* Dimension display */}
                        {cropDimensions && (
                            <View style={[styles.dimensionBadge, { left: cropBox.x + cropBox.width / 2 - 50, top: cropBox.y + cropBox.height + 8, backgroundColor: palette.primary }]}>
                                <Text style={styles.dimensionText}>{cropDimensions.widthPx} × {cropDimensions.heightPx}</Text>
                            </View>
                        )}

                        {/* Move area (center) */}
                        <View
                            {...handlers.move}
                            style={[styles.moveArea, { left: cropBox.x + CORNER_SIZE, top: cropBox.y + CORNER_SIZE, width: cropBox.width - CORNER_SIZE * 2, height: cropBox.height - CORNER_SIZE * 2 }]}
                        />

                        {/* Corner handles with animation */}
                        <Animated.View {...handlers.tl} style={[styles.cornerHandle, styles.cornerTL, { left: cropBox.x - 6, top: cropBox.y - 6, borderColor: palette.primary, transform: [{ scale: activeHandle === 'tl' ? pulseAnim : 1 }] }]} />
                        <Animated.View {...handlers.tr} style={[styles.cornerHandle, styles.cornerTR, { left: cropBox.x + cropBox.width - CORNER_SIZE + 6, top: cropBox.y - 6, borderColor: palette.primary, transform: [{ scale: activeHandle === 'tr' ? pulseAnim : 1 }] }]} />
                        <Animated.View {...handlers.bl} style={[styles.cornerHandle, styles.cornerBL, { left: cropBox.x - 6, top: cropBox.y + cropBox.height - CORNER_SIZE + 6, borderColor: palette.primary, transform: [{ scale: activeHandle === 'bl' ? pulseAnim : 1 }] }]} />
                        <Animated.View {...handlers.br} style={[styles.cornerHandle, styles.cornerBR, { left: cropBox.x + cropBox.width - CORNER_SIZE + 6, top: cropBox.y + cropBox.height - CORNER_SIZE + 6, borderColor: palette.primary, transform: [{ scale: activeHandle === 'br' ? pulseAnim : 1 }] }]} />

                        {/* Edge handles (only in free mode) */}
                        {!isLockedRatio && (
                            <>
                                <View {...handlers.t} style={[styles.edgeHandle, { left: cropBox.x + cropBox.width / 2 - EDGE_SIZE / 2, top: cropBox.y - 5, width: EDGE_SIZE, height: 10, backgroundColor: activeHandle === 't' ? palette.primary : '#FFF' }]} />
                                <View {...handlers.b} style={[styles.edgeHandle, { left: cropBox.x + cropBox.width / 2 - EDGE_SIZE / 2, top: cropBox.y + cropBox.height - 5, width: EDGE_SIZE, height: 10, backgroundColor: activeHandle === 'b' ? palette.primary : '#FFF' }]} />
                                <View {...handlers.l} style={[styles.edgeHandle, { left: cropBox.x - 5, top: cropBox.y + cropBox.height / 2 - EDGE_SIZE / 2, width: 10, height: EDGE_SIZE, backgroundColor: activeHandle === 'l' ? palette.primary : '#FFF' }]} />
                                <View {...handlers.r} style={[styles.edgeHandle, { left: cropBox.x + cropBox.width - 5, top: cropBox.y + cropBox.height / 2 - EDGE_SIZE / 2, width: 10, height: EDGE_SIZE, backgroundColor: activeHandle === 'r' ? palette.primary : '#FFF' }]} />
                            </>
                        )}
                    </>
                )}
            </View>

            {/* Controls Section - Only show for text scanning */}
            {scanType === 'text' && (
                <ScrollView style={styles.controlsScroll} showsVerticalScrollIndicator={false}>
                    {/* Aspect Ratio Selector (only visible in crop mode) */}
                    {isCropMode && (
                        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                            <Text style={[styles.cardTitle, { color: palette.text, marginBottom: 10 }]}>📐 Aspect Ratio</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.aspectRow}>
                                {ASPECT_RATIOS.map((ar, index) => (
                                    <Pressable
                                        key={ar.name}
                                        onPress={() => handleAspectRatioChange(index)}
                                        style={[
                                            styles.aspectBtn,
                                            {
                                                backgroundColor: selectedAspectRatio === index ? palette.primary : palette.border,
                                                borderColor: selectedAspectRatio === index ? palette.primary : 'transparent',
                                            }
                                        ]}
                                    >
                                        <Text style={styles.aspectIcon}>{ar.icon}</Text>
                                        <Text style={[styles.aspectText, { color: selectedAspectRatio === index ? '#FFF' : palette.text }]}>{ar.name}</Text>
                                    </Pressable>
                                ))}
                            </ScrollView>
                        </View>
                    )}

                    {/* Rotation */}
                    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                        <View style={styles.cardHeader}>
                            <Text style={[styles.cardTitle, { color: palette.text }]}>🔄 Rotation: {rotation}°</Text>
                            <Pressable onPress={handleResetRotation} style={[styles.resetBtn, { backgroundColor: palette.border }]}>
                                <Text style={{ color: palette.text, fontSize: 12 }}>Reset</Text>
                            </Pressable>
                        </View>
                        <Slider
                            style={styles.slider}
                            minimumValue={0}
                            maximumValue={360}
                            step={1}
                            value={rotation}
                            onValueChange={onRotationChange}
                            minimumTrackTintColor={palette.primary}
                            maximumTrackTintColor={palette.border}
                            thumbTintColor={palette.primary}
                        />
                    </View>

                    {/* Crop Toggle */}
                    <View style={styles.cropRow}>
                        <Pressable
                            onPress={handleToggleCrop}
                            style={({ pressed }) => [
                                styles.cropBtn,
                                {
                                    backgroundColor: isCropMode ? palette.primary : palette.surface,
                                    borderColor: palette.primary,
                                    borderWidth: 2,
                                    transform: [{ scale: pressed ? 0.97 : 1 }],
                                }
                            ]}
                        >
                            <Text style={{ fontSize: 18 }}>✂️</Text>
                            <Text style={[styles.cropBtnText, { color: isCropMode ? '#FFF' : palette.text }]}>
                                {isCropMode ? 'Crop ON' : 'Enable Crop'}
                            </Text>
                        </Pressable>
                        {cropBox && (
                            <Pressable
                                onPress={handleClearCrop}
                                style={({ pressed }) => [
                                    styles.cropBtn,
                                    {
                                        backgroundColor: '#FF4444',
                                        transform: [{ scale: pressed ? 0.97 : 1 }],
                                    }
                                ]}
                            >
                                <Text style={{ fontSize: 18 }}>✕</Text>
                                <Text style={styles.cropBtnText}>Clear</Text>
                            </Pressable>
                        )}
                    </View>

                    {/* Actions */}
                    <View style={styles.actionRow}>
                        <Pressable
                            onPress={handleRetake}
                            disabled={isProcessing}
                            accessibilityRole="button"
                            accessibilityLabel="Retake photo"
                            accessibilityHint="Go back and take a new photo"
                            style={({ pressed }) => [
                                styles.btn,
                                {
                                    backgroundColor: palette.surface,
                                    borderColor: palette.border,
                                    borderWidth: 1,
                                    flex: 1,
                                    transform: [{ scale: pressed ? 0.97 : 1 }],
                                }
                            ]}
                        >
                            <Text style={{ color: palette.text, fontWeight: '700', fontSize: 15 }}>↩ Retake</Text>
                        </Pressable>
                        <Pressable
                            onPress={handleProcessOCR}
                            disabled={isProcessing}
                            accessibilityRole="button"
                            accessibilityLabel="Scan text"
                            accessibilityHint="Process the image and extract text"
                            style={({ pressed }) => [
                                styles.btn,
                                styles.scanBtn,
                                {
                                    backgroundColor: '#10b981',
                                    flex: 1,
                                    opacity: isProcessing ? 0.7 : 1,
                                    transform: [{ scale: pressed && !isProcessing ? 0.97 : 1 }],
                                }
                            ]}
                        >
                            {isProcessing ? (
                                <ActivityIndicator color="#FFF" />
                            ) : (
                                <>
                                    <Text style={{ fontSize: 18 }}>📖</Text>
                                    <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 15, marginLeft: 6 }}>Scan Text</Text>
                                </>
                            )}
                        </Pressable>
                    </View>
                </ScrollView>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 12 },
    imageContainer: { flex: 1, marginBottom: 10, position: 'relative', borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
    image: { width: '100%', height: '100%' },
    overlay: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.6)' },
    cropBorder: { position: 'absolute', borderWidth: 2.5 },
    cropGlow: { borderColor: 'rgba(99, 102, 241, 0.4)', borderRadius: 2 },
    gridLine: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.25)' },
    moveArea: { position: 'absolute' },
    dimensionBadge: {
        position: 'absolute',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        minWidth: 100,
        alignItems: 'center',
    },
    dimensionText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
    cornerHandle: { position: 'absolute', width: CORNER_SIZE, height: CORNER_SIZE, backgroundColor: '#FFF', borderRadius: 4 },
    cornerTL: { borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 8, backgroundColor: 'transparent' },
    cornerTR: { borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 8, backgroundColor: 'transparent' },
    cornerBL: { borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 8, backgroundColor: 'transparent' },
    cornerBR: { borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 8, backgroundColor: 'transparent' },
    edgeHandle: { position: 'absolute', borderRadius: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 3, elevation: 4 },
    controlsScroll: { maxHeight: 280 },
    card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 10 },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    cardTitle: { fontSize: 15, fontWeight: '700' },
    resetBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
    slider: { width: '100%', height: 44 },
    aspectRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
    aspectBtn: {
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 10,
        alignItems: 'center',
        minWidth: 60,
        borderWidth: 2,
    },
    aspectIcon: { fontSize: 18, marginBottom: 2 },
    aspectText: { fontSize: 11, fontWeight: '600' },
    cropRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
    cropBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingVertical: 14,
        borderRadius: 12,
    },
    cropBtnText: { fontWeight: '700', fontSize: 15, color: '#FFF' },
    actionRow: { flexDirection: 'row', gap: 12, marginBottom: 10 },
    btn: {
        minHeight: 56,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
    },
    scanBtn: {
        flexDirection: 'row',
        shadowColor: '#6366F1',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
});
