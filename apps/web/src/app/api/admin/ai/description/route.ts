import { NextResponse } from "next/server";
import { db } from "@tramea/database";
import { AppError } from "@tramea/shared";
import { requireAdminApi } from "@/lib/auth";
import { generateEditorialCopy } from "@/lib/ai-description";
import {
  sanitizeCustomerDescription,
  sanitizeCustomerSubtitle,
} from "@/lib/customer-copy";

interface GenerateDescriptionBody {
  productId?: string;
  title?: string;
  category?: string;
  existingDescription?: string;
  specifications?: Record<string, string>;
  variants?: string[];
  saveToProduct?: boolean;
}

export async function POST(req: Request) {
  try {
    await requireAdminApi("products:write");

    if (!process.env.GEMINI_API_KEY?.trim()) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Vercel Environment Variables (and redeploy) to enable AI descriptions.",
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as GenerateDescriptionBody;
    const title = body.title?.trim();
    if (!title || title.length < 2) {
      return NextResponse.json(
        { error: "Product title is required to generate a description." },
        { status: 422 }
      );
    }

    const generated = await generateEditorialCopy({
      title,
      category: body.category,
      existingDescription: body.existingDescription,
      specifications: body.specifications,
      variants: body.variants,
    });

    const cleanDescription = sanitizeCustomerDescription(generated.description);
    const cleanSubtitle = sanitizeCustomerSubtitle(generated.subtitle) ?? "";

    // Optional background persistence directly onto a Product row
    if (body.saveToProduct && body.productId && cleanDescription) {
      const existing = await db.product.findUnique({
        where: { id: body.productId },
        select: { id: true, subtitle: true },
      });
      if (existing) {
        await db.product.update({
          where: { id: existing.id },
          data: {
            description: cleanDescription,
            ...(!existing.subtitle && cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
          },
        });
      }
    }

    return NextResponse.json({
      description: cleanDescription,
      subtitle: cleanSubtitle,
      model: generated.model,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate description." },
      { status: 502 }
    );
  }
}
