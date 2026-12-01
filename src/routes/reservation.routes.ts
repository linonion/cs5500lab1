import { Router } from "express";

import {
  cancelReservation,
  confirmReservation,
  getUserReservations,
  postReservation,
} from "../controllers/reservation.controller";
import { authenticate, authorizePathUser } from "../middleware/auth";

export const reservationRouter = Router();

reservationRouter.use("/reservations", authenticate);
reservationRouter.post("/reservations", postReservation);
reservationRouter.get(
  "/reservations/user/:userId",
  authorizePathUser,
  getUserReservations,
);
reservationRouter.patch("/reservations/:id/cancel", cancelReservation);
reservationRouter.patch("/reservations/:id/confirm", confirmReservation);
