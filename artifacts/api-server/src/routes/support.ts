import { desc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CreateSupportTicketBody,
  CreateSupportTicketResponse,
  ListSupportTicketsQueryParams,
  ListSupportTicketsResponse,
  UpdateSupportTicketBody,
  UpdateSupportTicketParams,
  UpdateSupportTicketResponse,
} from "@workspace/api-zod";
import {
  db,
  driversTable,
  ridersTable,
  supportTicketsTable,
} from "@workspace/db";

const router: IRouter = Router();

router.get("/support-tickets", async (req, res): Promise<void> => {
  const parsed = ListSupportTicketsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const tickets = await db
    .select()
    .from(supportTicketsTable)
    .where(
      parsed.data.status
        ? eq(supportTicketsTable.status, parsed.data.status)
        : undefined,
    )
    .orderBy(desc(supportTicketsTable.createdAt));
  res.json(ListSupportTicketsResponse.parse(tickets));
});

router.post("/support-tickets", async (req, res): Promise<void> => {
  const parsed = CreateSupportTicketBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const customerTable =
    parsed.data.customerRole === "rider" ? ridersTable : driversTable;
  const [customer] = await db
    .select({ id: customerTable.id })
    .from(customerTable)
    .where(eq(customerTable.id, parsed.data.customerId))
    .limit(1);
  if (!customer) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }

  const [ticket] = await db
    .insert(supportTicketsTable)
    .values({
      ...parsed.data,
      subject: parsed.data.subject.trim(),
      description: parsed.data.description.trim(),
    })
    .returning();
  res.status(201).json(CreateSupportTicketResponse.parse(ticket));
});

router.patch("/support-tickets/:id", async (req, res): Promise<void> => {
  const params = UpdateSupportTicketParams.safeParse(req.params);
  const body = UpdateSupportTicketBody.safeParse(req.body);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [ticket] = await db
    .update(supportTicketsTable)
    .set({
      status: body.data.status,
      ...(body.data.resolutionNotes !== undefined
        ? { resolutionNotes: body.data.resolutionNotes }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(supportTicketsTable.id, params.data.id))
    .returning();
  if (!ticket) {
    res.status(404).json({ error: "Support ticket not found" });
    return;
  }
  res.json(UpdateSupportTicketResponse.parse(ticket));
});

export default router;
