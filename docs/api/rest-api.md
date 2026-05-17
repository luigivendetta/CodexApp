# REST API

All endpoints return JSON and use bearer authentication except login, health, and pairing bootstrap endpoints.

- `POST /auth/login` returns a development token in MVP.
- `POST /auth/logout` invalidates the current token.
- `POST /devices/register` registers a mobile or desktop device public key.
- `GET /devices` lists registered devices.
- `DELETE /devices/:id` revokes a device.
- `POST /pairing/start` creates a short-lived desktop pairing challenge.
- `POST /pairing/confirm` confirms a mobile pairing response.
- `GET /sessions` lists minimal session metadata.
- `GET /privacy/export` exports account metadata.
- `DELETE /account` deletes account data.
- `GET /health` reports service health.
