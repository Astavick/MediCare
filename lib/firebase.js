import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "AIzaSyCnJGGedI0uzHsrVEWkBC7ESm-7WOx9JgY",
  authDomain: "medicare-f56ac.firebaseapp.com",
  projectId: "medicare-f56ac",
  storageBucket: "medicare-f56ac.firebasestorage.app",
  messagingSenderId: "929368370114",
  appId: "1:929368370114:web:b95e8a91057ffff3c8c45b"
}

const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = getFirestore(app)