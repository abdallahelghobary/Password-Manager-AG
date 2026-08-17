/**
 * ELGHOBARY.AG - Firebase Service
 * Handles Authentication and fetches the unique encryption key from Firestore.
 */
const FirebaseService = (() => {
  const firebaseConfig = {
    apiKey: "AIzaSyCMTlDwWhwMHw1MZkK5rC31L5_Xz6Tcj0E",
    authDomain: "password-manager-web-74c5a.firebaseapp.com",
    projectId: "password-manager-web-74c5a",
    storageBucket: "password-manager-web-74c5a.firebasestorage.app",
    messagingSenderId: "390877027546",
    appId: "1:390877027546:web:ee623eed1eb8fdce2299e3",
    measurementId: "G-69NBWC5G9K"
  };

  firebase.initializeApp(firebaseConfig);
  const auth = firebase.auth();
  const db = firebase.firestore();

  async function signup(email, password) {
    // 1 & 2 & 3: Create Firebase user
    const cred = await auth.createUserWithEmailAndPassword(email, password);
    
    // We must clear any existing local vault to prevent conflicts
    if (await Storage.vaultExists()) {
      await Storage.deleteVault();
    }
    
    // 4 & 5: Generate salt, derive key from same password, init vault, and sync to Firestore
    // Auth.createVault(password) internally generates the salt, derives the key,
    // initializes the vault, and Vault.persist() syncs it to Firestore using syncVault.
    await Auth.createVault(password);
    
    return cred.user;
  }

  async function login(email, password) {
    const cred = await auth.signInWithEmailAndPassword(email, password);
    return cred.user;
  }

  async function syncVault(salt, encryptedVault) {
    const user = auth.currentUser;
    if (!user) throw new Error("Must be logged in to sync vault");
    await db.collection('users').doc(user.uid).set({
      salt,
      encryptedVault,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  }

  async function fetchVault() {
    const user = auth.currentUser;
    if (!user) throw new Error("Must be logged in to fetch vault");
    const doc = await db.collection('users').doc(user.uid).get();
    if (doc.exists) {
      return doc.data();
    }
    return null;
  }

  async function resetPassword(email) {
    await auth.sendPasswordResetEmail(email);
  }

  async function logout() {
    await auth.signOut();
    Auth.lockVault();
    await Storage.deleteVault();
    localStorage.clear();
  }

  return { signup, login, resetPassword, logout, syncVault, fetchVault, auth, db };
})();
