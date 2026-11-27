# PulseBank REST API Reference

Base URL: `http://localhost:3000/api` · Interactive docs (Swagger): `http://localhost:3000/api/docs`

All request and response bodies are JSON. Every route except those marked **Public** needs the header `Authorization: Bearer <accessToken>` obtained from `POST /api/auth/login`.

The examples below are **real responses** captured from the automated Postman/Newman run against the seeded database (tokens shortened).

## Endpoint summary (36 endpoints)

| # | Method | Endpoint | Access | Description | Success | Errors |
|---|---|---|---|---|---|---|
| 1 | `GET` | `/api` | Public | Health check | 200 |  |
| 2 | `POST` | `/api/auth/register` | Public | Register a new customer | 201 | 400, 409 |
| 3 | `POST` | `/api/auth/login` | Public | Log in and receive a JWT (10 attempts/min) | 200 | 400, 401, 429 |
| 4 | `GET` | `/api/auth/profile` | Any logged-in user | Profile of the logged-in user | 200 | 401 |
| 5 | `PATCH` | `/api/auth/change-password` | Any logged-in user | Change own password | 200 | 400, 401 |
| 6 | `GET` | `/api/users` | STAFF, ADMIN | List users (role, search, page, limit) | 200 | 401, 403 |
| 7 | `GET` | `/api/users/:id` | STAFF, ADMIN | Get one user | 200 | 401, 403, 404 |
| 8 | `POST` | `/api/users` | ADMIN | Create a user with any role | 201 | 400, 403, 409 |
| 9 | `PATCH` | `/api/users/:id` | ADMIN | Update details, role or active flag | 200 | 400, 403, 404, 409 |
| 10 | `DELETE` | `/api/users/:id` | ADMIN | Delete a user without accounts/loans | 204 | 403, 404, 409 |
| 11 | `POST` | `/api/accounts` | Any logged-in user | Open an account (staff may pass userId) | 201 | 400, 403, 422 |
| 12 | `GET` | `/api/accounts` | Any logged-in user | List accounts (customers: own only) | 200 | 401 |
| 13 | `GET` | `/api/accounts/:id` | Owner or staff | Get one account | 200 | 403, 404 |
| 14 | `PUT` | `/api/accounts/:id` | Owner or staff | Replace type and nickname | 200 | 400, 403, 404, 422 |
| 15 | `PATCH` | `/api/accounts/:id/status` | STAFF, ADMIN | Freeze / unfreeze with reason | 200 | 400, 403, 409, 422 |
| 16 | `DELETE` | `/api/accounts/:id` | Owner or staff | Close account (zero balance, nothing on hold) | 204 | 403, 404, 422 |
| 17 | `GET` | `/api/accounts/:id/transactions` | Owner or staff | Account statement (paginated) | 200 | 403, 404 |
| 18 | `POST` | `/api/transactions/deposit` | Owner or staff | Deposit into an account | 201 | 400, 403, 404, 422 |
| 19 | `POST` | `/api/transactions/withdraw` | Owner or staff | Withdraw (fraud-screened) | 201 / 202 | 400, 403, 404, 422 |
| 20 | `POST` | `/api/transactions/transfer` | Owner or staff | Transfer by account number (fraud-screened) | 201 / 202 | 400, 403, 404, 422 |
| 21 | `GET` | `/api/transactions` | Any logged-in user | List with filters (type, status, accountId, from, to) | 200 | 400, 403 |
| 22 | `GET` | `/api/transactions/:id` | Involved owner or staff | Get one transaction | 200 | 403, 404 |
| 23 | `PATCH` | `/api/transactions/:id` | Initiator or staff | Edit the memo (description) only | 200 | 400, 403, 404 |
| 24 | `POST` | `/api/transactions/:id/reverse` | STAFF, ADMIN | Reverse a completed transaction | 200 | 403, 404, 422 |
| 25 | `GET` | `/api/fraud-alerts` | STAFF, ADMIN | List alerts (status, ruleCode) | 200 | 401, 403 |
| 26 | `GET` | `/api/fraud-alerts/stats` | STAFF, ADMIN | Dashboard totals | 200 | 401, 403 |
| 27 | `GET` | `/api/fraud-alerts/:id` | STAFF, ADMIN | Get one alert with its transaction | 200 | 403, 404 |
| 28 | `PATCH` | `/api/fraud-alerts/:id/review` | STAFF, ADMIN | CLEARED releases funds; CONFIRMED blocks + freezes | 200 | 400, 403, 404, 409 |
| 29 | `DELETE` | `/api/fraud-alerts/:id` | ADMIN | Delete a reviewed alert | 204 | 403, 404, 409 |
| 30 | `POST` | `/api/loans` | CUSTOMER | Apply for a loan | 201 | 400, 403, 409, 422 |
| 31 | `GET` | `/api/loans` | Any logged-in user | List loans (customers: own only) | 200 | 401 |
| 32 | `GET` | `/api/loans/:id` | Applicant or staff | Get one loan | 200 | 403, 404 |
| 33 | `PATCH` | `/api/loans/:id` | Applicant | Edit a PENDING application | 200 | 400, 403, 409 |
| 34 | `PATCH` | `/api/loans/:id/review` | STAFF, ADMIN | Approve or reject | 200 | 400, 403, 409 |
| 35 | `POST` | `/api/loans/:id/disburse` | STAFF, ADMIN | Credit approved loan to the account | 200 | 403, 409, 422 |
| 36 | `DELETE` | `/api/loans/:id` | Applicant or staff | Withdraw a PENDING application | 204 | 403, 404, 409 |

## HTTP status codes used

| Code | When |
|---|---|
| 200 OK | Successful read, update or action (login, review, disburse, reverse) |
| 201 Created | A new resource was created (register, user, account, completed transaction, loan) |
| 202 Accepted | Withdrawal/transfer accepted but ON HOLD for fraud review - no money moved yet |
| 204 No Content | Successful DELETE (user, account close, alert, loan application) |
| 400 Bad Request | Validation failed (DTO rules, unknown properties, same-account transfer) |
| 401 Unauthorized | Missing, invalid or expired JWT; wrong login credentials |
| 403 Forbidden | Valid token but wrong role, or the resource belongs to another customer |
| 404 Not Found | Resource id / account number does not exist |
| 409 Conflict | Duplicate email, already reviewed, pending loan exists, user has records |
| 422 Unprocessable Entity | Business rule broken: insufficient funds, frozen/closed account, invalid state |
| 429 Too Many Requests | Rate limit exceeded (login: 10/min, global: 100/min per IP) |

Every error uses the same shape:

```json
{
  "statusCode": 422,
  "error": "Unprocessable Entity",
  "message": "Insufficient funds. Available balance: 15000.00 PHP",
  "path": "/api/transactions/withdraw",
  "timestamp": "2026-11-27T05:12:01.512Z"
}
```

## Pagination

List endpoints accept `page` (default 1) and `limit` (default 10, max 100) and return `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`.

## Health

### `GET /api`

Health check. **Access:** Public. **Success:** 200

Request: `GET /api/`

Response: **200 OK**

```json
{
  "name": "PulseBank API",
  "status": "ok",
  "timestamp": "2026-11-27T05:25:14.082Z"
}
```

## Auth

### `POST /api/auth/register`

Register a new customer. **Access:** Public. **Success:** 201 · **Errors:** 400, 409

Request: `POST /api/auth/register`

```json
{
  "fullName": "Ana Reyes",
  "email": "ana.reyes.1795757114896@pulsebank.test",
  "password": "Customer@1234",
  "phone": "09191234567"
}
```

Response: **201 Created**

```json
{
  "id": 5,
  "fullName": "Ana Reyes",
  "email": "ana.reyes.1795757114896@pulsebank.test",
  "phone": "09191234567",
  "role": "CUSTOMER",
  "isActive": true,
  "createdAt": "2026-11-27T05:25:14.993Z",
  "updatedAt": "2026-11-27T05:25:14.993Z"
}
```

### `POST /api/auth/login`

Log in and receive a JWT (10 attempts/min). **Access:** Public. **Success:** 200 · **Errors:** 400, 401, 429

Request: `POST /api/auth/login`

```json
{
  "email": "juan.delacruz@pulsebank.test",
  "password": "Customer@1234"
}
```

Response: **200 OK**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.<payload>.<signature>",
  "tokenType": "Bearer",
  "expiresIn": "1h",
  "user": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "email": "juan.delacruz@pulsebank.test",
    "role": "CUSTOMER"
  }
}
```

### `GET /api/auth/profile`

Profile of the logged-in user. **Access:** Any logged-in user. **Success:** 200 · **Errors:** 401

Request: `GET /api/auth/profile`

Response: **200 OK**

```json
{
  "id": 3,
  "fullName": "Juan Dela Cruz",
  "email": "juan.delacruz@pulsebank.test",
  "phone": "09171234567",
  "role": "CUSTOMER",
  "isActive": true,
  "createdAt": "2026-08-24T05:25:09.517Z",
  "updatedAt": "2026-08-24T05:25:09.517Z"
}
```

### `PATCH /api/auth/change-password`

Change own password. **Access:** Any logged-in user. **Success:** 200 · **Errors:** 400, 401

Request: `PATCH /api/auth/change-password`

```json
{
  "currentPassword": "Customer@1234",
  "newPassword": "NewCustomer@5678"
}
```

Response: **200 OK**

```json
{
  "message": "Password changed successfully"
}
```

## Users

### `GET /api/users`

List users (role, search, page, limit). **Access:** STAFF, ADMIN. **Success:** 200 · **Errors:** 401, 403

Request: `GET /api/users?role=CUSTOMER&page=1&limit=10`

Response: **200 OK**

```json
{
  "data": [
    {
      "id": 3,
      "fullName": "Juan Dela Cruz",
      "email": "juan.delacruz@pulsebank.test",
      "phone": "09171234567",
      "role": "CUSTOMER",
      "isActive": true,
      "createdAt": "2026-08-24T05:25:09.517Z",
      "updatedAt": "2026-08-24T05:25:09.517Z"
    },
    "... 2 more"
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 3,
    "totalPages": 1
  }
}
```

### `GET /api/users/:id`

Get one user. **Access:** STAFF, ADMIN. **Success:** 200 · **Errors:** 401, 403, 404

Request: `GET /api/users/6`

Response: **200 OK**

```json
{
  "id": 6,
  "fullName": "Liza Garcia",
  "email": "teller.1795757115885@pulsebank.test",
  "phone": "09201234567",
  "role": "STAFF",
  "isActive": true,
  "createdAt": "2026-11-27T05:25:15.978Z",
  "updatedAt": "2026-11-27T05:25:15.978Z"
}
```

### `POST /api/users`

Create a user with any role. **Access:** ADMIN. **Success:** 201 · **Errors:** 400, 403, 409

Request: `POST /api/users`

```json
{
  "fullName": "Liza Garcia",
  "email": "teller.1795757115885@pulsebank.test",
  "password": "Teller@1234",
  "phone": "09201234567",
  "role": "STAFF"
}
```

Response: **201 Created**

```json
{
  "id": 6,
  "fullName": "Liza Garcia",
  "email": "teller.1795757115885@pulsebank.test",
  "phone": "09201234567",
  "role": "STAFF",
  "isActive": true,
  "createdAt": "2026-11-27T05:25:15.978Z",
  "updatedAt": "2026-11-27T05:25:15.978Z"
}
```

### `PATCH /api/users/:id`

Update details, role or active flag. **Access:** ADMIN. **Success:** 200 · **Errors:** 400, 403, 404, 409

Request: `PATCH /api/users/6`

```json
{
  "fullName": "Liza M. Garcia",
  "isActive": false
}
```

Response: **200 OK**

```json
{
  "id": 6,
  "fullName": "Liza M. Garcia",
  "email": "teller.1795757115885@pulsebank.test",
  "phone": "09201234567",
  "role": "STAFF",
  "isActive": false,
  "createdAt": "2026-11-27T05:25:15.978Z",
  "updatedAt": "2026-11-27T05:25:16.000Z"
}
```

### `DELETE /api/users/:id`

Delete a user without accounts/loans. **Access:** ADMIN. **Success:** 204 · **Errors:** 403, 404, 409

Request: `DELETE /api/users/6`

Response: **204 No Content**

## Accounts

### `POST /api/accounts`

Open an account (staff may pass userId). **Access:** Any logged-in user. **Success:** 201 · **Errors:** 400, 403, 422

Request: `POST /api/accounts`

```json
{
  "type": "CHECKING",
  "nickname": "Travel Fund"
}
```

Response: **201 Created**

```json
{
  "id": 4,
  "accountNumber": "100118044984",
  "nickname": "Travel Fund",
  "type": "CHECKING",
  "balance": 0,
  "currency": "PHP",
  "status": "ACTIVE",
  "statusReason": null,
  "userId": 3,
  "owner": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "email": "juan.delacruz@pulsebank.test"
  },
  "createdAt": "2026-11-27T05:25:16.721Z",
  "updatedAt": "2026-11-27T05:25:16.721Z"
}
```

### `GET /api/accounts`

List accounts (customers: own only). **Access:** Any logged-in user. **Success:** 200 · **Errors:** 401

Request: `GET /api/accounts`

Response: **200 OK**

```json
{
  "data": [
    {
      "id": 1,
      "accountNumber": "100100000001",
      "nickname": "Main Savings",
      "type": "SAVINGS",
      "balance": 125000,
      "currency": "PHP",
      "status": "ACTIVE",
      "statusReason": null,
      "userId": 3,
      "owner": {
        "id": 3,
        "fullName": "Juan Dela Cruz",
        "email": "juan.delacruz@pulsebank.test"
      },
      "createdAt": "2026-08-29T05:25:09.516Z",
      "updatedAt": "2026-08-29T05:25:09.516Z"
    },
    "... 2 more"
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 3,
    "totalPages": 1
  }
}
```

### `GET /api/accounts/:id`

Get one account. **Access:** Owner or staff. **Success:** 200 · **Errors:** 403, 404

Request: `GET /api/accounts/1`

Response: **200 OK**

```json
{
  "id": 1,
  "accountNumber": "100100000001",
  "nickname": "Main Savings",
  "type": "SAVINGS",
  "balance": 125000,
  "currency": "PHP",
  "status": "ACTIVE",
  "statusReason": null,
  "userId": 3,
  "owner": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "email": "juan.delacruz@pulsebank.test"
  },
  "createdAt": "2026-08-29T05:25:09.516Z",
  "updatedAt": "2026-08-29T05:25:09.516Z"
}
```

### `PUT /api/accounts/:id`

Replace type and nickname. **Access:** Owner or staff. **Success:** 200 · **Errors:** 400, 403, 404, 422

Request: `PUT /api/accounts/4`

```json
{
  "type": "SAVINGS",
  "nickname": "Japan Trip 2027"
}
```

Response: **200 OK**

```json
{
  "id": 4,
  "accountNumber": "100118044984",
  "nickname": "Japan Trip 2027",
  "type": "SAVINGS",
  "balance": 0,
  "currency": "PHP",
  "status": "ACTIVE",
  "statusReason": null,
  "userId": 3,
  "owner": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "email": "juan.delacruz@pulsebank.test"
  },
  "createdAt": "2026-11-27T05:25:16.721Z",
  "updatedAt": "2026-11-27T05:25:17.000Z"
}
```

### `PATCH /api/accounts/:id/status`

Freeze / unfreeze with reason. **Access:** STAFF, ADMIN. **Success:** 200 · **Errors:** 400, 403, 409, 422

Request: `PATCH /api/accounts/4/status`

```json
{
  "status": "FROZEN",
  "reason": "Customer reported lost phone"
}
```

Response: **200 OK**

```json
{
  "id": 4,
  "accountNumber": "100118044984",
  "nickname": "Japan Trip 2027",
  "type": "SAVINGS",
  "balance": 0,
  "currency": "PHP",
  "status": "FROZEN",
  "statusReason": "Customer reported lost phone",
  "userId": 3,
  "owner": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "email": "juan.delacruz@pulsebank.test"
  },
  "createdAt": "2026-11-27T05:25:16.721Z",
  "updatedAt": "2026-11-27T05:25:17.000Z"
}
```

### `DELETE /api/accounts/:id`

Close account (zero balance, nothing on hold). **Access:** Owner or staff. **Success:** 204 · **Errors:** 403, 404, 422

Request: `DELETE /api/accounts/4`

Response: **204 No Content**

### `GET /api/accounts/:id/transactions`

Account statement (paginated). **Access:** Owner or staff. **Success:** 200 · **Errors:** 403, 404

Request: `GET /api/accounts/1/transactions?page=1&limit=20`

Response: **200 OK**

```json
{
  "data": [
    {
      "id": 5,
      "referenceNo": "TXN-SEED-0005",
      "type": "TRANSFER",
      "amount": 55000,
      "status": "ON_HOLD",
      "description": "Payment for motorcycle",
      "remarks": "On hold pending fraud review",
      "sourceAccountId": 3,
      "sourceAccount": {
        "id": 3,
        "accountNumber": "100100000003"
      },
      "destinationAccountId": 1,
      "destinationAccount": {
        "id": 1,
        "accountNumber": "100100000001"
      },
      "initiatedById": 4,
      "initiatedBy": {
        "id": 4,
        "fullName": "Maria Santos",
        "role": "CUSTOMER"
      },
      "fraudAlert": {
        "id": 1,
        "ruleCode": "LARGE_AMOUNT",
        "riskScore": 60,
        "reason": "Amount 55000.00 is at or above the PHP 50,000 threshold",
        "status": "OPEN"
      },
      "createdAt": "2026-11-26T05:25:09.476Z",
      "updatedAt": "2026-11-26T05:25:09.476Z"
    },
    "... 2 more"
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 3,
    "totalPages": 1
  }
}
```

## Transactions

### `POST /api/transactions/deposit`

Deposit into an account. **Access:** Owner or staff. **Success:** 201 · **Errors:** 400, 403, 404, 422

Request: `POST /api/transactions/deposit`

```json
{
  "accountId": 1,
  "amount": 5000,
  "description": "Salary - November"
}
```

Response: **201 Created**

```json
{
  "id": 6,
  "referenceNo": "TXN-20261127-8689C57C",
  "type": "DEPOSIT",
  "amount": 5000,
  "status": "COMPLETED",
  "description": "Salary - November",
  "remarks": null,
  "sourceAccountId": null,
  "sourceAccount": null,
  "destinationAccountId": 1,
  "destinationAccount": {
    "id": 1,
    "accountNumber": "100100000001"
  },
  "initiatedById": 3,
  "initiatedBy": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "role": "CUSTOMER"
  },
  "fraudAlert": null,
  "createdAt": "2026-11-27T05:25:17.895Z",
  "updatedAt": "2026-11-27T05:25:17.895Z"
}
```

### `POST /api/transactions/withdraw`

Withdraw (fraud-screened). **Access:** Owner or staff. **Success:** 201 / 202 · **Errors:** 400, 403, 404, 422

Request: `POST /api/transactions/withdraw`

```json
{
  "accountId": 1,
  "amount": 1000,
  "description": "ATM withdrawal"
}
```

Response: **201 Created**

```json
{
  "id": 7,
  "referenceNo": "TXN-20261127-DD246934",
  "type": "WITHDRAWAL",
  "amount": 1000,
  "status": "COMPLETED",
  "description": "ATM withdrawal",
  "remarks": null,
  "sourceAccountId": 1,
  "sourceAccount": {
    "id": 1,
    "accountNumber": "100100000001"
  },
  "destinationAccountId": null,
  "destinationAccount": null,
  "initiatedById": 3,
  "initiatedBy": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "role": "CUSTOMER"
  },
  "fraudAlert": null,
  "createdAt": "2026-11-27T05:25:17.992Z",
  "updatedAt": "2026-11-27T05:25:17.992Z"
}
```

### `POST /api/transactions/transfer`

Transfer by account number (fraud-screened). **Access:** Owner or staff. **Success:** 201 / 202 · **Errors:** 400, 403, 404, 422

Request: `POST /api/transactions/transfer`

```json
{
  "sourceAccountId": 1,
  "destinationAccountNumber": "100100000003",
  "amount": 1500,
  "description": "Rent share"
}
```

Response: **201 Created**

```json
{
  "id": 8,
  "referenceNo": "TXN-20261127-810EE094",
  "type": "TRANSFER",
  "amount": 1500,
  "status": "COMPLETED",
  "description": "Rent share",
  "remarks": null,
  "sourceAccountId": 1,
  "sourceAccount": {
    "id": 1,
    "accountNumber": "100100000001"
  },
  "destinationAccountId": 3,
  "destinationAccount": {
    "id": 3,
    "accountNumber": "100100000003"
  },
  "initiatedById": 3,
  "initiatedBy": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "role": "CUSTOMER"
  },
  "fraudAlert": null,
  "createdAt": "2026-11-27T05:25:18.086Z",
  "updatedAt": "2026-11-27T05:25:18.086Z"
}
```

### `GET /api/transactions`

List with filters (type, status, accountId, from, to). **Access:** Any logged-in user. **Success:** 200 · **Errors:** 400, 403

Request: `GET /api/transactions?type=TRANSFER&page=1&limit=10`

Response: **200 OK**

```json
{
  "data": [
    {
      "id": 9,
      "referenceNo": "TXN-20261127-A3DD6706",
      "type": "TRANSFER",
      "amount": 60000,
      "status": "ON_HOLD",
      "description": "Car down payment",
      "remarks": "On hold pending fraud review",
      "sourceAccountId": 1,
      "sourceAccount": {
        "id": 1,
        "accountNumber": "100100000001"
      },
      "destinationAccountId": 3,
      "destinationAccount": {
        "id": 3,
        "accountNumber": "100100000003"
      },
      "initiatedById": 3,
      "initiatedBy": {
        "id": 3,
        "fullName": "Juan Dela Cruz",
        "role": "CUSTOMER"
      },
      "fraudAlert": {
        "id": 2,
        "ruleCode": "LARGE_AMOUNT",
        "riskScore": 60,
        "reason": "Amount 60000.00 is at or above the PHP 50,000 threshold",
        "status": "OPEN"
      },
      "createdAt": "2026-11-27T05:25:18.446Z",
      "updatedAt": "2026-11-27T05:25:18.446Z"
    },
    "... 3 more"
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 4,
    "totalPages": 1
  }
}
```

### `GET /api/transactions/:id`

Get one transaction. **Access:** Involved owner or staff. **Success:** 200 · **Errors:** 403, 404

Request: `GET /api/transactions/6`

Response: **200 OK**

```json
{
  "id": 6,
  "referenceNo": "TXN-20261127-8689C57C",
  "type": "DEPOSIT",
  "amount": 5000,
  "status": "COMPLETED",
  "description": "Salary - November",
  "remarks": null,
  "sourceAccountId": null,
  "sourceAccount": null,
  "destinationAccountId": 1,
  "destinationAccount": {
    "id": 1,
    "accountNumber": "100100000001"
  },
  "initiatedById": 3,
  "initiatedBy": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "role": "CUSTOMER"
  },
  "fraudAlert": null,
  "createdAt": "2026-11-27T05:25:17.895Z",
  "updatedAt": "2026-11-27T05:25:17.895Z"
}
```

### `PATCH /api/transactions/:id`

Edit the memo (description) only. **Access:** Initiator or staff. **Success:** 200 · **Errors:** 400, 403, 404

Request: `PATCH /api/transactions/6`

```json
{
  "description": "Salary - November (corrected)"
}
```

Response: **200 OK**

```json
{
  "id": 6,
  "referenceNo": "TXN-20261127-8689C57C",
  "type": "DEPOSIT",
  "amount": 5000,
  "status": "COMPLETED",
  "description": "Salary - November (corrected)",
  "remarks": null,
  "sourceAccountId": null,
  "sourceAccount": null,
  "destinationAccountId": 1,
  "destinationAccount": {
    "id": 1,
    "accountNumber": "100100000001"
  },
  "initiatedById": 3,
  "initiatedBy": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "role": "CUSTOMER"
  },
  "fraudAlert": null,
  "createdAt": "2026-11-27T05:25:17.895Z",
  "updatedAt": "2026-11-27T05:25:18.000Z"
}
```

### `POST /api/transactions/:id/reverse`

Reverse a completed transaction. **Access:** STAFF, ADMIN. **Success:** 200 · **Errors:** 403, 404, 422

Request: `POST /api/transactions/6/reverse`

```json
{
  "reason": "Duplicate deposit posted by teller"
}
```

Response: **200 OK**

```json
{
  "id": 6,
  "referenceNo": "TXN-20261127-8689C57C",
  "type": "DEPOSIT",
  "amount": 5000,
  "status": "REVERSED",
  "description": "Salary - November (corrected)",
  "remarks": "Duplicate deposit posted by teller",
  "sourceAccountId": null,
  "sourceAccount": null,
  "destinationAccountId": 1,
  "destinationAccount": {
    "id": 1,
    "accountNumber": "100100000001"
  },
  "initiatedById": 3,
  "initiatedBy": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "role": "CUSTOMER"
  },
  "fraudAlert": null,
  "createdAt": "2026-11-27T05:25:17.895Z",
  "updatedAt": "2026-11-27T05:25:19.000Z"
}
```

## Fraud Alerts

### `GET /api/fraud-alerts`

List alerts (status, ruleCode). **Access:** STAFF, ADMIN. **Success:** 200 · **Errors:** 401, 403

Request: `GET /api/fraud-alerts?status=OPEN`

Response: **200 OK**

```json
{
  "data": [
    {
      "id": 2,
      "transactionId": 9,
      "transaction": {
        "id": 9,
        "referenceNo": "TXN-20261127-A3DD6706",
        "type": "TRANSFER",
        "amount": 60000,
        "status": "ON_HOLD",
        "description": "Car down payment",
        "remarks": "On hold pending fraud review",
        "sourceAccountId": 1,
        "sourceAccount": {
          "id": 1,
          "accountNumber": "100100000001",
          "status": "ACTIVE"
        },
        "destinationAccountId": 3,
        "destinationAccount": {
          "id": 3,
          "accountNumber": "100100000003",
          "status": "ACTIVE"
        },
        "initiatedById": 3,
        "createdAt": "2026-11-27T05:25:18.446Z",
        "updatedAt": "2026-11-27T05:25:18.446Z"
      },
      "ruleCode": "LARGE_AMOUNT",
      "riskScore": 60,
      "reason": "Amount 60000.00 is at or above the PHP 50,000 threshold",
      "status": "OPEN",
      "reviewedById": null,
      "reviewedBy": null,
      "reviewNote": null,
      "reviewedAt": null,
      "createdAt": "2026-11-27T05:25:18.448Z"
    },
    "... 1 more"
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 2,
    "totalPages": 1
  }
}
```

### `GET /api/fraud-alerts/stats`

Dashboard totals. **Access:** STAFF, ADMIN. **Success:** 200 · **Errors:** 401, 403

Request: `GET /api/fraud-alerts/stats`

Response: **200 OK**

```json
{
  "totalAlerts": 2,
  "byStatus": {
    "OPEN": 2,
    "CLEARED": 0,
    "CONFIRMED": 0
  },
  "byRule": [
    {
      "ruleCode": "LARGE_AMOUNT",
      "count": 2,
      "averageRiskScore": 60
    }
  ],
  "transactionsOnHold": 2,
  "amountOnHold": 115000
}
```

### `GET /api/fraud-alerts/:id`

Get one alert with its transaction. **Access:** STAFF, ADMIN. **Success:** 200 · **Errors:** 403, 404

Request: `GET /api/fraud-alerts/2`

Response: **200 OK**

```json
{
  "id": 2,
  "transactionId": 9,
  "transaction": {
    "id": 9,
    "referenceNo": "TXN-20261127-A3DD6706",
    "type": "TRANSFER",
    "amount": 60000,
    "status": "ON_HOLD",
    "description": "Car down payment",
    "remarks": "On hold pending fraud review",
    "sourceAccountId": 1,
    "sourceAccount": {
      "id": 1,
      "accountNumber": "100100000001",
      "status": "ACTIVE"
    },
    "destinationAccountId": 3,
    "destinationAccount": {
      "id": 3,
      "accountNumber": "100100000003",
      "status": "ACTIVE"
    },
    "initiatedById": 3,
    "createdAt": "2026-11-27T05:25:18.446Z",
    "updatedAt": "2026-11-27T05:25:18.446Z"
  },
  "ruleCode": "LARGE_AMOUNT",
  "riskScore": 60,
  "reason": "Amount 60000.00 is at or above the PHP 50,000 threshold",
  "status": "OPEN",
  "reviewedById": null,
  "reviewedBy": null,
  "reviewNote": null,
  "reviewedAt": null,
  "createdAt": "2026-11-27T05:25:18.448Z"
}
```

### `PATCH /api/fraud-alerts/:id/review`

CLEARED releases funds; CONFIRMED blocks + freezes. **Access:** STAFF, ADMIN. **Success:** 200 · **Errors:** 400, 403, 404, 409

Request: `PATCH /api/fraud-alerts/2/review`

```json
{
  "decision": "CLEARED",
  "note": "Customer confirmed the transfer via phone call"
}
```

Response: **200 OK**

```json
{
  "id": 2,
  "transactionId": 9,
  "transaction": {
    "id": 9,
    "referenceNo": "TXN-20261127-A3DD6706",
    "type": "TRANSFER",
    "amount": 60000,
    "status": "COMPLETED",
    "description": "Car down payment",
    "remarks": "Released after fraud review",
    "sourceAccountId": 1,
    "sourceAccount": {
      "id": 1,
      "accountNumber": "100100000001",
      "status": "ACTIVE"
    },
    "destinationAccountId": 3,
    "destinationAccount": {
      "id": 3,
      "accountNumber": "100100000003",
      "status": "ACTIVE"
    },
    "initiatedById": 3,
    "createdAt": "2026-11-27T05:25:18.446Z",
    "updatedAt": "2026-11-27T05:25:19.000Z"
  },
  "ruleCode": "LARGE_AMOUNT",
  "riskScore": 60,
  "reason": "Amount 60000.00 is at or above the PHP 50,000 threshold",
  "status": "CLEARED",
  "reviewedById": 2,
  "reviewedBy": {
    "id": 2,
    "fullName": "Carlo Mendoza"
  },
  "reviewNote": "Customer confirmed the transfer via phone call",
  "reviewedAt": "2026-11-27T05:25:19.000Z",
  "createdAt": "2026-11-27T05:25:18.448Z"
}
```

### `DELETE /api/fraud-alerts/:id`

Delete a reviewed alert. **Access:** ADMIN. **Success:** 204 · **Errors:** 403, 404, 409

Request: `DELETE /api/fraud-alerts/2`

Response: **204 No Content**

## Loans

### `POST /api/loans`

Apply for a loan. **Access:** CUSTOMER. **Success:** 201 · **Errors:** 400, 403, 409, 422

Request: `POST /api/loans`

```json
{
  "principal": 50000,
  "termMonths": 12,
  "purpose": "Small sari-sari store capital",
  "disbursementAccountId": 3
}
```

Response: **201 Created**

```json
{
  "id": 2,
  "userId": 4,
  "applicant": {
    "id": 4,
    "fullName": "Maria Santos",
    "email": "maria.santos@pulsebank.test"
  },
  "disbursementAccountId": 3,
  "disbursementAccount": {
    "id": 3,
    "accountNumber": "100100000003"
  },
  "principal": 50000,
  "interestRate": 8,
  "termMonths": 12,
  "monthlyAmortization": 4349.42,
  "purpose": "Small sari-sari store capital",
  "status": "PENDING",
  "reviewedById": null,
  "reviewedBy": null,
  "decisionNote": null,
  "reviewedAt": null,
  "disbursementTransactionId": null,
  "disbursementTransaction": null,
  "disbursedAt": null,
  "createdAt": "2026-11-27T05:25:19.851Z",
  "updatedAt": "2026-11-27T05:25:19.851Z"
}
```

### `GET /api/loans`

List loans (customers: own only). **Access:** Any logged-in user. **Success:** 200 · **Errors:** 401

Request: `GET /api/loans?status=PENDING`

Response: **200 OK**

```json
{
  "data": [
    {
      "id": 2,
      "userId": 4,
      "applicant": {
        "id": 4,
        "fullName": "Maria Santos",
        "email": "maria.santos@pulsebank.test"
      },
      "disbursementAccountId": 3,
      "disbursementAccount": {
        "id": 3,
        "accountNumber": "100100000003"
      },
      "principal": 60000,
      "interestRate": 10,
      "termMonths": 24,
      "monthlyAmortization": 2768.7,
      "purpose": "Small sari-sari store capital",
      "status": "PENDING",
      "reviewedById": null,
      "reviewedBy": null,
      "decisionNote": null,
      "reviewedAt": null,
      "disbursementTransactionId": null,
      "disbursementTransaction": null,
      "disbursedAt": null,
      "createdAt": "2026-11-27T05:25:19.851Z",
      "updatedAt": "2026-11-27T05:25:20.000Z"
    },
    "... 1 more"
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 2,
    "totalPages": 1
  }
}
```

### `GET /api/loans/:id`

Get one loan. **Access:** Applicant or staff. **Success:** 200 · **Errors:** 403, 404

Request: `GET /api/loans/2`

Response: **200 OK**

```json
{
  "id": 2,
  "userId": 4,
  "applicant": {
    "id": 4,
    "fullName": "Maria Santos",
    "email": "maria.santos@pulsebank.test"
  },
  "disbursementAccountId": 3,
  "disbursementAccount": {
    "id": 3,
    "accountNumber": "100100000003"
  },
  "principal": 50000,
  "interestRate": 8,
  "termMonths": 12,
  "monthlyAmortization": 4349.42,
  "purpose": "Small sari-sari store capital",
  "status": "PENDING",
  "reviewedById": null,
  "reviewedBy": null,
  "decisionNote": null,
  "reviewedAt": null,
  "disbursementTransactionId": null,
  "disbursementTransaction": null,
  "disbursedAt": null,
  "createdAt": "2026-11-27T05:25:19.851Z",
  "updatedAt": "2026-11-27T05:25:19.851Z"
}
```

### `PATCH /api/loans/:id`

Edit a PENDING application. **Access:** Applicant. **Success:** 200 · **Errors:** 400, 403, 409

Request: `PATCH /api/loans/2`

```json
{
  "principal": 60000,
  "termMonths": 24
}
```

Response: **200 OK**

```json
{
  "id": 2,
  "userId": 4,
  "applicant": {
    "id": 4,
    "fullName": "Maria Santos",
    "email": "maria.santos@pulsebank.test"
  },
  "disbursementAccountId": 3,
  "disbursementAccount": {
    "id": 3,
    "accountNumber": "100100000003"
  },
  "principal": 60000,
  "interestRate": 10,
  "termMonths": 24,
  "monthlyAmortization": 2768.7,
  "purpose": "Small sari-sari store capital",
  "status": "PENDING",
  "reviewedById": null,
  "reviewedBy": null,
  "decisionNote": null,
  "reviewedAt": null,
  "disbursementTransactionId": null,
  "disbursementTransaction": null,
  "disbursedAt": null,
  "createdAt": "2026-11-27T05:25:19.851Z",
  "updatedAt": "2026-11-27T05:25:20.000Z"
}
```

### `PATCH /api/loans/:id/review`

Approve or reject. **Access:** STAFF, ADMIN. **Success:** 200 · **Errors:** 400, 403, 409

Request: `PATCH /api/loans/2/review`

```json
{
  "decision": "APPROVED",
  "note": "Good credit standing, stable income",
  "interestRate": 9.5
}
```

Response: **200 OK**

```json
{
  "id": 2,
  "userId": 4,
  "applicant": {
    "id": 4,
    "fullName": "Maria Santos",
    "email": "maria.santos@pulsebank.test"
  },
  "disbursementAccountId": 3,
  "disbursementAccount": {
    "id": 3,
    "accountNumber": "100100000003"
  },
  "principal": 60000,
  "interestRate": 9.5,
  "termMonths": 24,
  "monthlyAmortization": 2754.87,
  "purpose": "Small sari-sari store capital",
  "status": "APPROVED",
  "reviewedById": 2,
  "reviewedBy": {
    "id": 2,
    "fullName": "Carlo Mendoza"
  },
  "decisionNote": "Good credit standing, stable income",
  "reviewedAt": "2026-11-27T05:25:20.000Z",
  "disbursementTransactionId": null,
  "disbursementTransaction": null,
  "disbursedAt": null,
  "createdAt": "2026-11-27T05:25:19.851Z",
  "updatedAt": "2026-11-27T05:25:20.000Z"
}
```

### `POST /api/loans/:id/disburse`

Credit approved loan to the account. **Access:** STAFF, ADMIN. **Success:** 200 · **Errors:** 403, 409, 422

Request: `POST /api/loans/2/disburse`

Response: **200 OK**

```json
{
  "id": 2,
  "userId": 4,
  "applicant": {
    "id": 4,
    "fullName": "Maria Santos",
    "email": "maria.santos@pulsebank.test"
  },
  "disbursementAccountId": 3,
  "disbursementAccount": {
    "id": 3,
    "accountNumber": "100100000003"
  },
  "principal": 60000,
  "interestRate": 9.5,
  "termMonths": 24,
  "monthlyAmortization": 2754.87,
  "purpose": "Small sari-sari store capital",
  "status": "DISBURSED",
  "reviewedById": 2,
  "reviewedBy": {
    "id": 2,
    "fullName": "Carlo Mendoza"
  },
  "decisionNote": "Good credit standing, stable income",
  "reviewedAt": "2026-11-27T05:25:20.000Z",
  "disbursementTransactionId": 10,
  "disbursementTransaction": {
    "id": 10,
    "referenceNo": "TXN-20261127-4EAF22F4"
  },
  "disbursedAt": "2026-11-27T05:25:20.000Z",
  "createdAt": "2026-11-27T05:25:19.851Z",
  "updatedAt": "2026-11-27T05:25:20.000Z"
}
```

### `DELETE /api/loans/:id`

Withdraw a PENDING application. **Access:** Applicant or staff. **Success:** 204 · **Errors:** 403, 404, 409

Request: `DELETE /api/loans/3`

Response: **204 No Content**

## Negative-case examples

### Profile WITHOUT token (401)

`GET /api/auth/profile`

Response: **401 Unauthorized**

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Missing or invalid access token",
  "path": "/api/auth/profile",
  "timestamp": "2026-11-27T05:25:15.651Z"
}
```

### Customer lists users (403)

`GET /api/users`

Response: **403 Forbidden**

```json
{
  "statusCode": 403,
  "error": "Forbidden",
  "message": "This action requires one of these roles: STAFF, ADMIN",
  "path": "/api/users",
  "timestamp": "2026-11-27T05:25:16.528Z"
}
```

### Register - invalid input (400)

`POST /api/auth/register`

```json
{
  "fullName": "",
  "email": "not-an-email",
  "password": "weak",
  "isAdmin": true
}
```

Response: **400 Bad Request**

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": [
    "property isAdmin should not exist",
    "fullName should not be empty",
    "email must be an email",
    "password must be 8-64 characters and contain an uppercase letter, a lowercase letter, a number and a special character"
  ],
  "path": "/api/auth/register",
  "timestamp": "2026-11-27T05:25:15.084Z"
}
```

### Withdraw - insufficient funds (422)

`POST /api/transactions/withdraw`

```json
{
  "accountId": 2,
  "amount": 900000
}
```

Response: **422 Unprocessable Entity**

```json
{
  "statusCode": 422,
  "error": "Unprocessable Entity",
  "message": "Insufficient funds. Available balance: 15000.00 PHP",
  "path": "/api/transactions/withdraw",
  "timestamp": "2026-11-27T05:25:18.177Z"
}
```

### Large transfer - flagged ON HOLD (202)

`POST /api/transactions/transfer`

```json
{
  "sourceAccountId": 1,
  "destinationAccountNumber": "100100000003",
  "amount": 60000,
  "description": "Car down payment"
}
```

Response: **202 Accepted**

```json
{
  "id": 9,
  "referenceNo": "TXN-20261127-A3DD6706",
  "type": "TRANSFER",
  "amount": 60000,
  "status": "ON_HOLD",
  "description": "Car down payment",
  "remarks": "On hold pending fraud review",
  "sourceAccountId": 1,
  "sourceAccount": {
    "id": 1,
    "accountNumber": "100100000001"
  },
  "destinationAccountId": 3,
  "destinationAccount": {
    "id": 3,
    "accountNumber": "100100000003"
  },
  "initiatedById": 3,
  "initiatedBy": {
    "id": 3,
    "fullName": "Juan Dela Cruz",
    "role": "CUSTOMER"
  },
  "fraudAlert": {
    "id": 2,
    "ruleCode": "LARGE_AMOUNT",
    "riskScore": 60,
    "reason": "Amount 60000.00 is at or above the PHP 50,000 threshold",
    "status": "OPEN"
  },
  "createdAt": "2026-11-27T05:25:18.446Z",
  "updatedAt": "2026-11-27T05:25:18.446Z"
}
```

### Review same alert again (409)

`PATCH /api/fraud-alerts/2/review`

```json
{
  "decision": "CONFIRMED",
  "note": "Second review attempt"
}
```

Response: **409 Conflict**

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "message": "Fraud alert #2 was already reviewed (CLEARED)",
  "path": "/api/fraud-alerts/2/review",
  "timestamp": "2026-11-27T05:25:19.527Z"
}
```
