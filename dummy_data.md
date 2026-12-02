# CampusPass Dummy & Demo Data Reference

This file lists all demo accounts, sample events, and sample QR pass data currently stored in the CampusPass PostgreSQL database.

---

## 1. Organizer Account

| Name | Email | Password | Role | User ID |
| :--- | :--- | :--- | :--- | :--- |
| Priya Sharma | `organizer@campuspass.edu` | `Organizer@123` | `ORGANIZER` | `eed5904a-7170-40b5-a669-8a02d7dc5ac9` |

---

## 2. Student Accounts (12 Total)

All demo student accounts share the password **`Student@123`**.

| # | Name | Email | Password | Roll Number | User ID |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Aarav Mehta | `aarav@campuspass.edu` | `Student@123` | `CS23B1001` | `e0338170-e643-4966-b8c9-214e8419249d` |
| 2 | Diya Nair | `diya@campuspass.edu` | `Student@123` | `EC23B1042` | `8b500dcf-6797-4632-bdf0-0fa3aac41a84` |
| 3 | Rohan Verma | `rohan.verma@campuspass.edu` | `Student@123` | `CS23B1011` | `9096ee45-bde6-44d1-aad1-38575e09fc3b` |
| 4 | Ananya Iyer | `ananya.iyer@campuspass.edu` | `Student@123` | `CS23B1012` | `28785505-eda9-4faf-92e1-f775704d7161` |
| 5 | Kabir Malhotra | `kabir.malhotra@campuspass.edu` | `Student@123` | `EC23B1013` | `a04ddce8-f93f-4aa3-a790-7e4a56205938` |
| 6 | Sneha Kulkarni | `sneha.kulkarni@campuspass.edu` | `Student@123` | `EE23B1014` | `8d8fda38-51f7-4ba4-a09e-b4ca895d3df4` |
| 7 | Vikram Singh | `vikram.singh@campuspass.edu` | `Student@123` | `ME23B1015` | `85b1d3ca-fdcf-4098-91b0-0f1016cc4bab` |
| 8 | Meera Krishnan | `meera.krishnan@campuspass.edu` | `Student@123` | `IT23B1016` | `0a599909-b204-44fc-a7f9-bf67654dde35` |
| 9 | Aditya Joshi | `aditya.joshi@campuspass.edu` | `Student@123` | `CS23B1017` | `5de907db-8dd1-4109-9419-7edda011faa0` |
| 10 | Priyanka Das | `priyanka.das@campuspass.edu` | `Student@123` | `EC23B1018` | `018ad9d7-a0f6-4634-a44a-45dce14772cc` |
| 11 | Siddharth Rao | `siddharth.rao@campuspass.edu` | `Student@123` | `CE23B1019` | `9af91d73-07a1-40b1-9fe4-313810b1d6f9` |
| 12 | Neha Kapoor | `neha.kapoor@campuspass.edu` | `Student@123` | `IT23B1020` | `7696ae71-1d52-4867-ac5e-b93c8029f3c2` |

---

## 3. Sample College Fest Events (3 Total)

| Title | Club Name | Venue | Date (UTC) | Capacity | Registered | Event ID |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| TechNova 24-Hour Hackathon | ACM Student Chapter | Main Auditorium & Innovation Lab | `2026-12-06T09:00:00.000Z` | 120 | 1 | `11111111-1111-4111-8111-111111111101` |
| Rhythm & Sparks: Cultural Fest Night | Cultural & Music Society | Open Air Amphitheatre | `2026-12-09T18:00:00.000Z` | 250 | 0 | `11111111-1111-4111-8111-111111111102` |
| Hands-On Robotics & ROS2 Bootcamp | Robotics & Automation Club | Block C — Robotics Seminar Hall | `2026-12-13T14:00:00.000Z` | 40 | 0 | `11111111-1111-4111-8111-111111111103` |

---

## 4. Pre-Issued Sample QR Pass (For Gate Scanner Testing)

- **Student:** Aarav Mehta (`CS23B1001`)
- **Event:** TechNova 24-Hour Hackathon (`11111111-1111-4111-8111-111111111101`)
- **Registration ID:** `47d3ccdc-92b3-4cfc-b8b6-dedfadff7874`
- **Status:** Not yet checked in (`checkedIn: false`)

Paste this JSON directly into the **Gate Scanner** manual token box (with *TechNova 24-Hour Hackathon* selected):

```json
{"registrationId":"47d3ccdc-92b3-4cfc-b8b6-dedfadff7874","eventId":"11111111-1111-4111-8111-111111111101","userId":"e0338170-e643-4966-b8c9-214e8419249d","signature":"5a734ffe146e4e7a0c5ce3d1ac9fa51ef7ae438817f5d4da09c814017617ed19"}
```

> **Tip:** Scanning/verifying it once returns **Green (Valid Entry)**. Verifying it a second time returns **Yellow (Already Checked In)**. Modifying any character in `userId` or `signature` returns **Red (Invalid Pass)**.
