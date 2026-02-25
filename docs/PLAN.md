# Course Application Draft Recovery Plan

## Context

When users apply for the BEMS course and the payment gateway fails (or they drop off midway), their progress is saved as a `DRAFT` in the database. When they return and verify their email, we want to detect this draft and prompt them:

1. Proceed with the draft
2. Discard the draft and start fresh

If they choose to discard, the draft will be permanently deleted from the database.

## Proposed Implementation Phase (Phase 2)

We will use the **Backend Specialist** and **Frontend Specialist** to execute the following steps in parallel.

### 1. Backend Changes (`packages/api/src/routes/applications.ts`)

- **Update `/verify-email-otp`:**
  - After successfully verifying the OTP, query the database for any existing application with `status = 'DRAFT'` and `applicantEmail = email`.
  - Include the draft data in the success response.
- **Add `DELETE /drafts/:id` Endpoint:**
  - Allow deleting an existing draft by its ID. It will verify the email matches or simply accept the deletion if requested (since this happens right after email verification).

### 2. Frontend Changes (`apps/landing/src/components/islands/ApplicationWizard.tsx`)

- **State Management:**
  - Add a new state `existingDraft` to hold the draft returned from the OTP verification.
- **UI Updates:**
  - When `existingDraft` is detected after email verification, show a Prompt/Modal inside Step 0 instead of the regular fields.
  - The Prompt will display: "We found an incomplete application associated with this email."
  - Buttons: **"Proceed with Draft"** and **"Discard & Start Fresh"**.
- **Action Handlers:**
  - **Proceed:** Load the draft's `id` into `appId` (saving it to `localStorage`), populate the `form` state with `stepData`, and set `step` to `currentStep`.
  - **Discard:** Send a `DELETE` request to `/drafts/:id` to permanently remove it from the DB, clear `existingDraft`, generate a new `appId`, and let the user fill out the empty form.

## Verification

- Test verifying an email with no prior draft (starts fresh).
- Fill out some fields, go to Step 2, then reload the page (or clear localStorage to simulate device switch).
- Re-verify the same email. Ensure the "Draft Found" prompt appears.
- Test "Discard": ensure the DB record is deleted and a clean form is presented.
- Test "Proceed": ensure the form values are restored and the user jumps to the correct step, ensuring payment works with the old draft ID.
