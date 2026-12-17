// =====================================================================
// Firebase settings
//
// Leave apiKey empty to run in LOCAL DEMO MODE: accounts and progress are
// saved only on this phone/browser (good for testing and for your demo).
//
// To use a real online database (Firebase Auth + Cloud Firestore):
//   1. Go to https://console.firebase.google.com → Add project
//   2. Build → Authentication → Get started → enable "Email/Password"
//      (and "Anonymous" if you want the Guest button to sync too)
//   3. Build → Firestore Database → Create database
//   4. Project settings → Your apps → Web app (</>) → copy the config here
//   5. Authentication → Settings → Authorized domains → add
//      <your-github-username>.github.io
// See README.md for the Firestore security rules to paste in.
// =====================================================================
export const firebaseConfig = {
  apiKey: 'AIzaSyDdiV4cf6Ji2jaY__os5xuRtOvWjg9TNts',
  authDomain: 'reprosciencev3.firebaseapp.com',
  projectId: 'reprosciencev3',
  storageBucket: 'reprosciencev3.firebasestorage.app',
  messagingSenderId: '491578430380',
  appId: '1:491578430380:web:cbd3d41cd9936536712009',
  measurementId: 'G-Q7Z2EZ250B',
};
