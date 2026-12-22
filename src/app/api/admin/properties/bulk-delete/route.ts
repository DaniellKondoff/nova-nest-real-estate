import { NextRequest, NextResponse } from "next/server";
import { getServerClient } from "@/lib/supabase/server";
import {
  bulkRemovalResponse,
  errorResponse,
  makeInventoryService,
  parseBulkIds,
} from "@/modules/listings/inventory/server";

export async function POST(request: NextRequest) {
  try {
    const supabase = await getServerClient();

    // Check authentication
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Неоторизиран достъп" },
        { status: 401 }
      );
    }

    // Check if user is admin
    const { data: adminProfile, error: adminError } = await supabase
      .from("admin_profiles")
      .select("role")
      .eq("user_id", user.id)
      .single();

    if (adminError || !adminProfile) {
      return NextResponse.json(
        { error: "Нямате администраторски права" },
        { status: 403 }
      );
    }

    const ids = parseBulkIds(await request.json());
    return bulkRemovalResponse(await makeInventoryService(supabase).removeMany(ids));
  } catch (error) {
    return errorResponse(error);
  }
}
