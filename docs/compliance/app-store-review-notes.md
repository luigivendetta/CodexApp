# App Store Review Notes

AgentDock Mobile is a remote developer workflow client. It does not execute arbitrary code on iPhone or iPad and does not download executable scripts that change app behavior.

All project code execution happens on the user's explicitly paired desktop or laptop through the AgentDock Desktop Bridge. Pairing is user-initiated by scanning a QR code shown by the desktop bridge. The app accesses the camera only for QR pairing with the purpose string: "Used only to pair your phone with your desktop bridge."

Source code is not uploaded to AgentDock servers by default. The backend relays encrypted task messages, device presence, and push notification events. Users can revoke paired devices and delete account data.

AgentDock Mobile is not affiliated with OpenAI. AI-generated code may be incorrect and must be reviewed by the user before use.
