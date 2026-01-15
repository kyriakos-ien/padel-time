import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    ActivityIndicator,
    TouchableOpacity,
    Alert,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../constants/theme';

interface PaymentCheckoutProps {
    visible: boolean;
    clientSecret: string;
    amount: number;
    currency?: string;
    onSuccess: (paymentIntentId: string) => void;
    onCancel: () => void;
    onError: (error: string) => void;
}

/**
 * Payment Checkout Component
 * Uses WebView with Stripe's hosted payment page for Expo Go compatibility
 */
export const PaymentCheckout: React.FC<PaymentCheckoutProps> = ({
    visible,
    clientSecret,
    amount,
    currency = 'eur',
    onSuccess,
    onCancel,
    onError,
}) => {
    const [loading, setLoading] = useState(true);
    const [webViewUrl, setWebViewUrl] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
        if (visible && clientSecret) {
            const publishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';

            console.log('[PaymentCheckout] Initializing with:', {
                hasClientSecret: !!clientSecret,
                clientSecretPrefix: clientSecret?.substring(0, 10),
                hasPublishableKey: !!publishableKey,
                amount,
            });

            if (!publishableKey) {
                console.error('[PaymentCheckout] Missing Stripe publishable key');
                setErrorMessage('Stripe publishable key not configured. Please check your .env file.');
                setLoading(false);
                return;
            }

            // Validate client secret format (should start with pi_ or contain _secret_)
            if (!clientSecret.includes('_secret_')) {
                console.error('[PaymentCheckout] Invalid client secret format:', clientSecret?.substring(0, 20));
                setErrorMessage('Invalid payment intent format. Please try again.');
                setLoading(false);
                return;
            }

            // Clear any previous error
            setErrorMessage(null);

            // Create a simple HTML page that uses Stripe.js to confirm the payment
            // This works in Expo Go via WebView
            const html = `
<!DOCTYPE html>
<html>
<head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <script src="https://js.stripe.com/v3/"></script>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 20px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            background: #f5f5f5;
        }
        .container {
            max-width: 400px;
            width: 100%;
            background: white;
            border-radius: 8px;
            padding: 24px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        .amount {
            font-size: 32px;
            font-weight: 600;
            text-align: center;
            margin-bottom: 24px;
            color: #1a1a1a;
        }
        #card-element {
            padding: 12px;
            border: 1px solid #ddd;
            border-radius: 4px;
            margin-bottom: 16px;
        }
        #card-errors {
            color: #dc3545;
            font-size: 14px;
            margin-bottom: 16px;
            min-height: 20px;
        }
        button {
            width: 100%;
            padding: 14px;
            background: #007AFF;
            color: white;
            border: none;
            border-radius: 4px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
        }
        button:disabled {
            background: #ccc;
            cursor: not-allowed;
        }
        .loading {
            text-align: center;
            padding: 20px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="amount">€${(amount / 100).toFixed(2)}</div>
        <div id="card-element"></div>
        <div id="card-errors" role="alert"></div>
        <button id="submit-button">Pay €${(amount / 100).toFixed(2)}</button>
        <div id="loading" class="loading" style="display: none;">
            Processing payment...
        </div>
    </div>
    <script>
        const stripe = Stripe('${publishableKey}');
        const elements = stripe.elements();
        const cardElement = elements.create('card', {
            style: {
                base: {
                    fontSize: '16px',
                    color: '#1a1a1a',
                    '::placeholder': {
                        color: '#aab7c4',
                    },
                },
            },
        });
        cardElement.mount('#card-element');

        const cardErrors = document.getElementById('card-errors');
        const submitButton = document.getElementById('submit-button');
        const loadingDiv = document.getElementById('loading');

        cardElement.on('change', function(event) {
            if (event.error) {
                cardErrors.textContent = event.error.message;
            } else {
                cardErrors.textContent = '';
            }
        });

        submitButton.addEventListener('click', async function() {
            submitButton.disabled = true;
            loadingDiv.style.display = 'block';

            try {
                const { error, paymentIntent } = await stripe.confirmCardPayment(
                    '${clientSecret}',
                    {
                        payment_method: {
                            card: cardElement,
                        },
                    }
                );

                if (error) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({
                        type: 'error',
                        message: error.message || 'Payment failed. Please check your card details and try again.'
                    }));
                    submitButton.disabled = false;
                    loadingDiv.style.display = 'none';
                } else if (paymentIntent) {
                    if (paymentIntent.status === 'succeeded') {
                        window.ReactNativeWebView.postMessage(JSON.stringify({
                            type: 'success',
                            paymentIntentId: paymentIntent.id
                        }));
                    } else if (paymentIntent.status === 'requires_action') {
                        // Handle 3D Secure or other actions
                        window.ReactNativeWebView.postMessage(JSON.stringify({
                            type: 'error',
                            message: 'Additional authentication required. Please complete the verification.'
                        }));
                        submitButton.disabled = false;
                        loadingDiv.style.display = 'none';
                    } else {
                        window.ReactNativeWebView.postMessage(JSON.stringify({
                            type: 'error',
                            message: 'Payment is still processing. Status: ' + paymentIntent.status
                        }));
                        submitButton.disabled = false;
                        loadingDiv.style.display = 'none';
                    }
                }
            } catch (err) {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                    type: 'error',
                    message: err.message || 'Payment failed'
                }));
                submitButton.disabled = false;
                loadingDiv.style.display = 'none';
            }
        });
    </script>
</body>
</html>`;

            // Use html source directly instead of base64 for better compatibility
            console.log('[PaymentCheckout] Setting webViewUrl, html length:', html.length);
            setWebViewUrl(html);
        }
    }, [visible, clientSecret, amount, currency]);

    // Log render state
    console.log('[PaymentCheckout] Render state:', {
        visible,
        hasWebViewUrl: !!webViewUrl,
        webViewUrlLength: webViewUrl?.length,
        errorMessage,
        loading,
    });

    const handleWebViewMessage = (event: any) => {
        try {
            const data = JSON.parse(event.nativeEvent.data);
            
            if (data.type === 'success') {
                setLoading(false);
                onSuccess(data.paymentIntentId);
            } else if (data.type === 'error') {
                setLoading(false);
                onError(data.message);
            }
        } catch (error) {
            console.error('Error parsing WebView message:', error);
        }
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            presentationStyle="pageSheet"
            onRequestClose={onCancel}
        >
            <View style={styles.container}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity onPress={onCancel} style={styles.closeButton}>
                        <Ionicons name="close" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Payment</Text>
                    <View style={styles.placeholder} />
                </View>

                {/* WebView or Error */}
                {errorMessage ? (
                    <View style={styles.errorContainer}>
                        <Ionicons name="alert-circle" size={48} color={colors.error} />
                        <Text style={styles.errorTitle}>Payment Error</Text>
                        <Text style={styles.errorText}>{errorMessage}</Text>
                        <TouchableOpacity style={styles.retryButton} onPress={onCancel}>
                            <Text style={styles.retryButtonText}>Close</Text>
                        </TouchableOpacity>
                    </View>
                ) : webViewUrl ? (
                    <WebView
                        source={{ html: webViewUrl }}
                        style={styles.webview}
                        onMessage={handleWebViewMessage}
                        onLoadStart={() => {
                            console.log('[PaymentCheckout] WebView load started');
                            setLoading(true);
                        }}
                        onLoadEnd={() => {
                            console.log('[PaymentCheckout] WebView load ended');
                            setLoading(false);
                        }}
                        onError={(syntheticEvent) => {
                            const { nativeEvent } = syntheticEvent;
                            console.error('[PaymentCheckout] WebView error:', nativeEvent);
                            setErrorMessage(`WebView error: ${nativeEvent.description}`);
                        }}
                        onHttpError={(syntheticEvent) => {
                            const { nativeEvent } = syntheticEvent;
                            console.error('[PaymentCheckout] WebView HTTP error:', nativeEvent.statusCode);
                        }}
                        javaScriptEnabled={true}
                        domStorageEnabled={true}
                        originWhitelist={['*']}
                    />
                ) : (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color={colors.primary} />
                        <Text style={styles.loadingText}>Loading payment form...</Text>
                    </View>
                )}

                {loading && (
                    <View style={styles.loadingOverlay}>
                        <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                )}
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        backgroundColor: colors.background,
    },
    closeButton: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        ...typography.h3,
        color: colors.text,
    },
    placeholder: {
        width: 40,
    },
    webview: {
        flex: 1,
        backgroundColor: colors.background,
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.md,
    },
    loadingText: {
        ...typography.body,
        color: colors.textSecondary,
    },
    loadingOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    errorContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.xl,
        gap: spacing.md,
    },
    errorTitle: {
        ...typography.h3,
        color: colors.text,
        marginTop: spacing.sm,
    },
    errorText: {
        ...typography.body,
        color: colors.textSecondary,
        textAlign: 'center',
    },
    retryButton: {
        marginTop: spacing.lg,
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
        backgroundColor: colors.primary,
        borderRadius: borderRadius.md,
    },
    retryButtonText: {
        ...typography.button,
        color: colors.textInverse,
    },
});
