import { NextResponse } from 'next/server';
export async function GET(){
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key||!key.startsWith('sb_publishable_'))return NextResponse.json({error:'Missing public configuration'},{status:500});
 return NextResponse.json({url,key},{headers:{'Cache-Control':'no-store'}});
}
