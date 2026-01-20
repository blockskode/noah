# Firestore Security Rules
## Browser-Based Mario-Style Racing Game

This document defines Firestore security rules for the game.
Rules enforce:
- Authenticated access only
- Users can only read/write their own profile
- Users can only create score records for themselves
- Scores are append-only (no updates/deletes)
- Optional: restrict leaderboard writes to server-side only

---

## Assumptions

Collections:
- users/{uid}
- profiles/{uid}
- scores/{score_id}
- leaderboards/{track_id} (optional)

Firestore rules are designed for Firebase v2 rules syntax.

---

## Rules (Firestore)

```rules
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() {
      return request.auth != null;
    }

    function isOwner(uid) {
      return signedIn() && request.auth.uid == uid;
    }

    function onlyAllowedKeys(allowedKeys) {
      return request.resource.data.keys().hasOnly(allowedKeys);
    }

    function isCreateOnly() {
      return request.method == "create";
    }

    // -------------------------
    // users collection
    // -------------------------
    match /users/{uid} {
      allow read: if isOwner(uid);
      allow create: if isOwner(uid)
        && onlyAllowedKeys(["uid","email","created_at"])
        && request.resource.data.uid == request.auth.uid;

      // No updates/deletes by clients in MVP
      allow update, delete: if false;
    }

    // -------------------------
    // profiles collection
    // -------------------------
    match /profiles/{uid} {
      allow read: if isOwner(uid);

      // Allow create and update for own profile
      allow create: if isOwner(uid)
        && onlyAllowedKeys(["user_id","selected_persona","selected_vehicle","updated_at"])
        && request.resource.data.user_id == request.auth.uid;

      allow update: if isOwner(uid)
        && onlyAllowedKeys(["user_id","selected_persona","selected_vehicle","updated_at"])
        && request.resource.data.user_id == request.auth.uid;

      allow delete: if false;
    }

    // -------------------------
    // scores collection
    // -------------------------
    match /scores/{scoreId} {
      // Read rules:
      // Option A (MVP-friendly): allow authenticated reads for leaderboard UI
      // Option B (more strict): allow read only for owner, and use Cloud Function/aggregates for leaderboard
      allow read: if signedIn();

      // Create score records only (append-only)
      allow create: if signedIn()
        && onlyAllowedKeys(["user_id","track_id","persona","vehicle","score","lap_time","created_at"])
        && request.resource.data.user_id == request.auth.uid
        && request.resource.data.score is number
        && request.resource.data.lap_time is number;

      // No updates or deletes for score records
      allow update, delete: if false;
    }

    // -------------------------
    // leaderboards collection (optional)
    // -------------------------
    match /leaderboards/{trackId} {
      // Allow reads to authenticated users
      allow read: if signedIn();

      // Restrict writes to server-side only (Cloud Functions using Admin SDK bypass rules)
      allow create, update, delete: if false;
    }
  }
}
```

---

## Notes

- Scores are append-only to prevent tampering after submission.
- If cheating becomes a concern, switch score submission to Cloud Functions and:
  - make /scores writes server-only
  - validate lap_time bounds and score bounds
- Leaderboards can remain query-based (reading from scores) or server-precomputed.

---

End of document.
