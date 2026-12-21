import { NextRequest, NextResponse } from "next/server";
import { revalidatePublicPages } from "@/lib/revalidate";
import { getServerClient } from "@/lib/supabase/server";
import { deletePropertyImagesByUrls } from "@/lib/storage";
import { errorResponse, makePropertyService, parsePropertyId } from "@/modules/listings/property/server";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const propertyId = parsePropertyId((await params).id);
    const property = await makePropertyService(supabase).update(propertyId, await request.json());
    return NextResponse.json({ property }, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;
    const propertyId = parseInt(id);

    if (isNaN(propertyId)) {
      return NextResponse.json(
        { error: "Невалиден ID на имот" },
        { status: 400 }
      );
    }

    // Check if property exists
    const { data: property, error: fetchError } = await supabase
      .from("properties")
      .select("id")
      .eq("id", propertyId)
      .single();

    if (fetchError || !property) {
      return NextResponse.json(
        { error: "Имотът не е намерен" },
        { status: 404 }
      );
    }

    // Fetch property images so we can remove the files from Storage before hard-deleting
    const { data: images, error: imagesError } = await supabase
      .from("property_images")
      .select("url")
      .eq("property_id", propertyId);

    if (imagesError) {
      console.error("Property images fetch error:", imagesError);
      return NextResponse.json(
        { error: "Грешка при изтриване на имот" },
        { status: 500 }
      );
    }

    try {
      await deletePropertyImagesByUrls((images ?? []).map((img) => img.url));
    } catch (storageError) {
      console.error("Property images storage delete error:", storageError);
      return NextResponse.json(
        { error: "Грешка при изтриване на снимките от хранилището" },
        { status: 500 }
      );
    }

    // Hard delete: permanently remove the property row (cascades to property_images,
    // property_property_features, property_embeddings, crm_contact_properties;
    // sets inquiries.property_id / testimonials.property_id to NULL)
    const { error: deleteError } = await supabase
      .from("properties")
      .delete()
      .eq("id", propertyId);

    if (deleteError) {
      console.error("Property delete error:", deleteError);
      return NextResponse.json(
        { error: "Грешка при изтриване на имот" },
        { status: 500 }
      );
    }

    revalidatePublicPages();

    return NextResponse.json(
      { message: "Имотът е изтрит успешно" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error deleting property:", error);
    return NextResponse.json(
      { error: "Вътрешна грешка на сървъра" },
      { status: 500 }
    );
  }
}

