# Stripe Payment Setup Guide

## Prerequisites

1. ✅ Stripe test account created
2. ✅ Stripe API keys obtained
3. ✅ Stripe CLI installed (for webhook testing)

## Step 1: Install Dependencies

Run the following command to install the required packages:

```bash
npm install
```

Or if using yarn:

```bash
yarn install
```

## Step 2: Set Up Environment Variables

Create a `.env` file in the root directory of your project with the following variables:

```env
# API Configuration
# For physical device testing, replace localhost with your computer's local IP address
# Example: EXPO_PUBLIC_API_URL=http://192.168.1.100:3000
EXPO_PUBLIC_API_URL=http://localhost:3000

# Stripe Configuration
# Get this from: https://dashboard.stripe.com/test/apikeys
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key_here
```

### Finding Your Local IP Address (for device testing)

**On macOS:**
```bash
ifconfig | grep "inet " | grep -v 127.0.0.1
```

**On Windows:**
```bash
ipconfig
```

Look for your local network IP (usually starts with 192.168.x.x or 10.0.x.x)

**Important:** Make sure your phone and computer are on the same WiFi network.

## Step 3: Set Up Backend Environment Variables

In your `backend/.env` file, make sure you have:

```env
STRIPE_SECRET_KEY=sk_test_your_secret_key_here
STRIPE_WEBHOOK_SECRET=whsec_xxxxx  # We'll get this in Step 5
```

## Step 4: Start Your Backend

Make sure your backend is running on the configured port (default: 3000):

```bash
cd backend
npm start
```

## Step 5: Set Up Webhook Testing (Optional but Recommended)

For local webhook testing, use Stripe CLI:

1. **Login to Stripe CLI:**
   ```bash
   stripe login
   ```

2. **Forward webhooks to your local backend:**
   ```bash
   stripe listen --forward-to localhost:3000/webhooks/stripe
   ```

3. **Copy the webhook signing secret** (starts with `whsec_...`) and add it to your `backend/.env`:
   ```env
   STRIPE_WEBHOOK_SECRET=whsec_xxxxx
   ```

4. **Keep this terminal open** while testing payments - it will show webhook events in real-time.

## Step 6: Test the Payment Flow

1. **Start Expo:**
   ```bash
   npm start
   ```

2. **Open the app** on your device or simulator

3. **Navigate to Create Game** screen

4. **Select a court and time slot**

5. **Click "Continue to Payment"**

6. **Use test card:**
   - Card Number: `4242 4242 4242 4242`
   - Expiry: Any future date (e.g., `12/25`)
   - CVC: Any 3 digits (e.g., `123`)
   - ZIP: Any 5 digits (e.g., `12345`)

7. **Complete the payment** - you should see a success message

## Test Cards

Stripe provides several test cards for different scenarios:

| Card Number | Scenario |
|------------|----------|
| `4242 4242 4242 4242` | Success |
| `4000 0000 0000 0002` | Card declined |
| `4000 0025 0000 3155` | Requires 3D Secure authentication |
| `4000 0000 0000 9995` | Insufficient funds |

## Troubleshooting

### Payment form doesn't load
- Check that `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` is set correctly
- Make sure the key starts with `pk_test_` (for test mode)
- Restart Expo after changing environment variables

### Can't connect to backend
- If testing on physical device, make sure you're using your computer's IP address, not `localhost`
- Ensure backend is running
- Check firewall settings
- Make sure phone and computer are on the same WiFi network

### Webhooks not working
- Make sure Stripe CLI is running with `stripe listen`
- Verify `STRIPE_WEBHOOK_SECRET` in backend `.env` matches the CLI output
- Check backend logs for webhook errors

### Payment succeeds but booking not confirmed
- Check webhook delivery in Stripe dashboard
- Verify webhook endpoint is accessible
- Check backend logs for webhook processing errors

## Next Steps

Once testing is successful:
1. Set up production Stripe account
2. Update environment variables for production
3. Configure production webhook endpoint
4. Test with real cards (in production mode)

## Support

For Stripe-specific issues, check:
- [Stripe Documentation](https://stripe.com/docs)
- [Stripe Test Cards](https://stripe.com/docs/testing)
- [Stripe CLI Documentation](https://stripe.com/docs/stripe-cli)
