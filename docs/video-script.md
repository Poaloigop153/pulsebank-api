# PulseBank: Demo Video Script (target 7–9 minutes)

This script follows the six required steps **in the required order**. Read it a couple of times, then explain in your own words. Don't read it word for word. Times in brackets are a guide.

---

## Before you hit record (checklist)

1. XAMPP Control Panel → **Start MySQL** (and Apache if you use phpMyAdmin).
2. Reset the demo data so the video starts clean:
   ```bash
   cd backend
   npm run seed
   ```
3. **Stop** any running backend. You will start it on camera.
4. Postman: import `postman/PulseBank.postman_collection.json` and open the folder **"7. Video demo - CRUD sequence (Loans)"**.
5. VS Code: open these files in tabs, in this order:
   - `backend/src/loans/loans.controller.ts`
   - `backend/src/loans/dto/loan.dto.ts`
   - `backend/src/loans/loans.service.ts`
   - `backend/src/loans/loan-calculator.ts`
   - `backend/src/loans/loan.entity.ts`
   - `backend/src/app.module.ts` (guards)
6. Browser tab: phpMyAdmin → database `pulsebank` → table `loans`.
7. Close notifications, zoom VS Code and Postman so text is readable (Ctrl + `+`).

---

## 0. Intro [0:00 – 0:30]

> "Hi, I'm **[your name]** from **[section]**. This is **PulseBank**, an intelligent online banking and fraud prevention system. It's my ITEC 116 final project, based on my Lab 03 proposal. The backend is built with NestJS, TypeORM and MySQL, secured with JWT. It has five modules (auth and users, accounts, transactions, fraud detection and loans) and exposes 36 REST endpoints."

---

## Step 1: Start the backend with no errors [0:30 – 1:15]

Open the VS Code terminal and run:

```bash
cd backend
npm run start:dev
```

> "I'm starting the server in watch mode. NestJS loads each module (you can see TypeOrmModule, AuthModule, AccountsModule, TransactionsModule, LoansModule) and maps every route. Each line here is one endpoint. There are no errors, and the API is running at localhost port 3000 under `/api`. TypeORM is connected to the MySQL database called `pulsebank`."

Scroll the log slowly so the **Mapped {/api/...}** route lines are visible, then show the final line *"PulseBank API running on http://localhost:3000/api"*.

---

## Step 2: Log in and receive a JWT [1:15 – 2:00]

In Postman, send **Demo 1 - Login (Maria)**.

> "This is a POST to `/api/auth/login` with an email and password. The server finds the user, compares the password with the **bcrypt hash** stored in the database (we never store plain passwords), and returns **200 OK** with an `accessToken`. That token is a JWT signed with our secret key. It contains the user id, email and role, and it expires in one hour."

Open the **Tests** tab briefly:

> "This test script saves the token into a collection variable, so every next request sends it automatically in the `Authorization: Bearer` header."

---

## Step 3: Full CRUD sequence in Postman (Loans module) [2:00 – 4:00]

**CREATE**: send **Demo 2 - CREATE loan application**.
> "Maria applies for an ₱80,000 loan over 24 months. The response is **201 Created**. Notice I only sent the principal, term, purpose and account. The server computed the **interest rate (10%)** and the **monthly amortization**, and set the status to **PENDING**. The client can't choose its own interest rate."

**READ**: send **Demo 3 - READ loan application**.
> "GET `/api/loans/{id}` returns the loan with **200 OK**, together with the account it will be credited to."

**UPDATE**: send **Demo 4 - UPDATE loan application**.
> "PATCH changes only the fields I send. I lowered it to ₱60,000 over 12 months. The server re-calculated the rate to **8%** and a new monthly payment. Editing is only allowed while the loan is still PENDING. After approval the API returns 409 Conflict."

**DELETE**: send **Demo 5 - DELETE loan application**, then **Demo 6 - READ deleted loan (404)**.
> "DELETE withdraws the application. The response is **204 No Content**, so there's no body. If I try to read it again, I get **404 Not Found**, which proves the row is gone."

*(Optional, 15 seconds)*: send **4. Transactions → Large transfer - flagged ON HOLD (202)** after logging in as Juan.
> "This is the fraud engine. A ₱60,000 transfer comes back **202 Accepted** with status ON_HOLD and a fraud alert, and no money has moved yet."

---

## Step 4: Walk through the layers in the real code [4:00 – 6:45]

Trace the **CREATE** request from step 3:

```
Client (Postman) -> Controller -> Service -> Repository -> Database
Client (response) <- Controller <- Service <------------------- +
```

**a) Guards first: `app.module.ts`**
> "Before any controller runs, three global guards check the request: the **ThrottlerGuard** for rate limiting, the **JwtAuthGuard**, which verifies the token signature and expiry (that's the 401 you'll see later), and the **RolesGuard**, which checks the user's role. The global **ValidationPipe** in `main.ts` then validates the body against the DTO."

**b) Controller: `loans.controller.ts` (around line 28)**
> "`@Post()` maps POST `/api/loans` to the `create` method. `@Roles(Role.CUSTOMER)` means only customers can apply. `@Body()` gives me the validated `CreateLoanDto`, and `@CurrentUser()` gives the logged-in user taken from the JWT, not from the request body, so nobody can apply in someone else's name. The controller has no business logic. It just passes the DTO and the user to the service."

**c) DTO: `dto/loan.dto.ts`**
> "These decorators are the validation rules: the principal must be between 5,000 and 1 million, the term 6 to 60 months, and the purpose at least 5 characters. If any rule fails, the request is rejected with 400 before it ever reaches the service."

**d) Service: `loans.service.ts`, `create()` (around line 44)**
> "This is the business logic layer.
> - Line 45: it checks the disbursement account really belongs to this customer and is ACTIVE.
> - Line 47: it uses the repository to check that the customer has no other PENDING loan, and returns 409 if they do.
> - Line 52: it picks the interest rate by term, and `loan-calculator.ts` applies the standard amortization formula.
> - Line 53: `loansRepository.create()` builds a `Loan` entity object.
> - Line 63: `loansRepository.save()` hands it to TypeORM."

**e) Repository & Entity: `loan.entity.ts`**
> "The `Loan` class is mapped to the `loans` table by `@Entity('loans')`. Each `@Column` is a column. Money uses `DECIMAL(15,2)`, never float. `@ManyToOne` defines the foreign keys: `user_id` to users and `disbursement_account_id` to accounts. The repository turns `save()` into a parameterized **INSERT INTO loans ...** that MySQL executes."

**f) The way back**
> "MySQL returns the new id. The service calls `findOne()` (line 64), which re-reads the loan with a query builder that joins only safe fields of the applicant and the account. That's why you saw `applicant` and `disbursementAccount` in the response, but no password hash. The service returns the entity to the controller, and NestJS serializes it to JSON with **201 Created**. If anything throws along the way, the global exception filter turns it into a consistent JSON error."

---

## Step 5: Protected route without a token [6:45 – 7:15]

Send **Demo 7 - Protected route WITHOUT token (401)**. Show that the Authorization tab is set to *No Auth*.

> "Here I call GET `/api/loans` with no token. The JwtAuthGuard stops it before it reaches the controller, so the response is **401 Unauthorized**: 'Missing or invalid access token'. Every route is protected by default. Only health, register and login are marked public."

*(Optional)*: send **2. Users → Customer lists users (403)**.
> "With a valid customer token but the wrong role, the response is 403 Forbidden."

---

## Step 6: Show that the database matches [7:15 – 8:15]

In phpMyAdmin, open `pulsebank` → `loans` → **Browse**.

> "This is the real MySQL table. The loan I created and then deleted in Postman is gone. Its id is skipped in the sequence because the row was inserted and then removed. The seeded pending loan for Juan is still here."

Click the **Structure** tab, then *Relation view* (or the Designer):
> "You can see the foreign keys: `user_id` and `disbursement_account_id` are real constraints, with ON DELETE RESTRICT so financial records can't be orphaned."

*(Optional)*: open `transactions` and `fraud_alerts` to show the held ₱60,000 transfer from the optional step.

---

## Closing [8:15 – 8:45]

> "That's PulseBank: JWT-secured REST endpoints, a normalized MySQL database through TypeORM, and real-time fraud screening with a review workflow. Everything is tested by a Postman collection with 156 automated assertions. Thank you!"

---

### After recording

- Upload to YouTube (**Unlisted**) or Google Drive (**Anyone with the link → Viewer**).
- Open the link in an **incognito window** to confirm it plays.
- Paste the link on the documentation cover page.
