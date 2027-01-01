// Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyDx092ZSus8vJ8NTkQ_UZkgKoaqt5sP9yI",
  authDomain: "projectelectricity-de990.firebaseapp.com",
  projectId: "projectelectricity-de990",
  storageBucket: "projectelectricity-de990.firebasestorage.app",
  messagingSenderId: "243803926514",
  appId: "1:243803926514:web:e94ef4bd6308bc9ebcc56b",
  measurementId: "G-6HD0EG0WGH"
};

// Initialize Firebase (compat)
firebase.initializeApp(firebaseConfig);

// Services
const auth = firebase.auth();
const db = firebase.firestore();

console.log("✅ Firebase initialized");
