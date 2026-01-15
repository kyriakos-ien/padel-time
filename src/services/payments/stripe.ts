import { Platform } from 'react-native';
import { initStripe, useStripe } from '@stripe/stripe-react-native';

// Initialize Stripe with publishable key
const STRIPE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';

// Initialize Stripe (call this in App.tsx)
export function initializeStripe() {
    if (!STRIPE_PUBLISHABLE_KEY) {
        console.warn('Stripe publishable key not found. Payments will not work.');
        return;
    }
    
    initStripe({
        publishableKey: STRIPE_PUBLISHABLE_KEY,
        merchantIdentifier: 'merchant.com.padeltime', // Optional, for Apple Pay
    });
}

// Payment result types
export interface PaymentResult {
    success: boolean;
    paymentIntentId?: string;
    error?: string;
    errorCode?: string;
}

// Payment service
export const stripeService = {
    /**
     * Confirm a PaymentIntent using the native Stripe SDK
     * Note: This requires a custom dev client, not Expo Go
     */
    async confirmPaymentIntent(
        clientSecret: string,
        paymentMethodId?: string
    ): Promise<PaymentResult> {
        try {
            // This will only work with custom dev client
            // For Expo Go, we'll use an alternative approach
            if (Platform.OS === 'web' || !STRIPE_PUBLISHABLE_KEY) {
                throw new Error('Native Stripe SDK not available. Use WebView checkout instead.');
            }

            // Note: useStripe hook needs to be called in a component
            // This is a service wrapper, so we'll handle it differently
            return {
                success: false,
                error: 'Use PaymentCheckout component for payment confirmation',
            };
        } catch (error: any) {
            return {
                success: false,
                error: error.message || 'Payment failed',
            };
        }
    },

    /**
     * Create a Stripe Checkout Session URL for WebView payment
     * This works in Expo Go
     */
    async createCheckoutSession(
        clientSecret: string,
        amount: number,
        currency: string = 'eur'
    ): Promise<string> {
        // For Expo Go, we'll use a WebView with Stripe's hosted payment page
        // The backend should create a Checkout Session and return the URL
        // For now, we'll use PaymentIntent confirmation page
        
        const checkoutUrl = `https://checkout.stripe.com/pay/${clientSecret}`;
        return checkoutUrl;
    },
};

// Export Stripe initialization
export default stripeService;
