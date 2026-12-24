import { Router, type IRouter } from "express";
import dashboardRouter from "./dashboard";
import driversRouter from "./drivers";
import healthRouter from "./health";
import pricingRouter from "./pricing";
import ridersRouter from "./riders";
import ridesRouter from "./rides";
import supportRouter from "./support";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(ridersRouter);
router.use(driversRouter);
router.use(pricingRouter);
router.use(ridesRouter);
router.use(adminRouter);
router.use(supportRouter);

export default router;
