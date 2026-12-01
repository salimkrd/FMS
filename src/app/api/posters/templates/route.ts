import { NextRequest, NextResponse } from 'next/server';
import { syncWorkloadIdentityToken } from '@/lib/firebase/admin';
import { resolveApiFestivalScope } from '@/lib/firebase/festivalApiScope';
import { AuthService } from '@/services/authService';
import { PosterService } from '@/services/posterService';
import { adminToken, posterBody, posterError, privateHeaders } from '../_helpers';

export async function GET(request: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    const token = adminToken(request);
    const admin = await AuthService.assertAdmin(token);
    const scope = resolveApiFestivalScope(request, admin);
    const templates = await PosterService.listTemplates(token, scope);
    return NextResponse.json({ templates }, { headers: privateHeaders });
  } catch (error) { return posterError(error); }
}

export async function PUT(request: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    const token = adminToken(request);
    const admin = await AuthService.assertAdmin(token);
    const scope = resolveApiFestivalScope(request, admin);
    const body = await posterBody(request);
    const templates = await PosterService.saveTemplate(token, body.template, scope);
    return NextResponse.json({ templates }, { headers: privateHeaders });
  } catch (error) { return posterError(error); }
}

export async function DELETE(request: NextRequest) {
  try {
    await syncWorkloadIdentityToken();
    const token = adminToken(request);
    const admin = await AuthService.assertAdmin(token);
    const scope = resolveApiFestivalScope(request, admin);
    const templates = await PosterService.deleteTemplate(token, request.nextUrl.searchParams.get('id') || '', scope);
    return NextResponse.json({ templates }, { headers: privateHeaders });
  } catch (error) { return posterError(error); }
}
