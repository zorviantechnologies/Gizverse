import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import type { RoomStatus } from '@/lib/types';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  let body: {
    action: 'create_room' | 'update_room' | 'delete_room' | 'assign_team' | 'unassign_team';
    room_id?: string;
    room_code?: string;
    name?: string;
    building?: string;
    floor?: string;
    capacity?: number;
    status?: RoomStatus;
    team_id?: string;
    seat_label?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  const now = new Date().toISOString();

  if (body.action === 'create_room') {
    const cap = Math.max(1, Number(body.capacity) || 1);
    const code = String(body.room_code ?? '').trim().toUpperCase();
    if (!code || !body.name?.trim()) return jsonResponse({ error: 'Room code and name are required.' }, 400);
    if (db.rooms.some((r) => r.room_code === code)) return jsonResponse({ error: 'Room code already exists.' }, 409);
    const room = {
      id: generateId('rm'),
      room_code: code,
      name: body.name.trim(),
      building: String(body.building ?? 'Innovation Block').trim(),
      floor: String(body.floor ?? '1st Floor').trim(),
      capacity: cap,
      status: body.status ?? 'available',
      created_at: now,
      updated_at: now,
    };
    db.rooms.push(room);
    logAudit(db, user, 'ROOM_CREATED', 'rooms', room.id, { code });
    persistStore(db);
    return jsonResponse({ ok: true, room }, 201);
  }

  if (body.action === 'update_room' && body.room_id) {
    const room = db.rooms.find((r) => r.id === body.room_id);
    if (!room) return jsonResponse({ error: 'Room not found.' }, 404);
    const currentAssigned = db.room_allocations.filter((ra) => ra.room_id === room.id).length;
    const nextCap = body.capacity !== undefined ? Math.max(1, Number(body.capacity) || 1) : room.capacity;
    if (nextCap < currentAssigned) {
      return jsonResponse({ error: `Cannot lower capacity below currently assigned teams (${currentAssigned}).` }, 400);
    }
    if (body.name?.trim()) room.name = body.name.trim();
    if (body.building?.trim()) room.building = body.building.trim();
    if (body.floor?.trim()) room.floor = body.floor.trim();
    if (body.status) room.status = body.status;
    room.capacity = nextCap;
    room.updated_at = now;
    logAudit(db, user, 'ROOM_UPDATED', 'rooms', room.id, { capacity: nextCap });
    persistStore(db);
    return jsonResponse({ ok: true, room });
  }

  if (body.action === 'delete_room' && body.room_id) {
    const hasAlloc = db.room_allocations.some((ra) => ra.room_id === body.room_id);
    if (hasAlloc) return jsonResponse({ error: 'Unassign all teams before deleting this room.' }, 409);
    db.rooms = db.rooms.filter((r) => r.id !== body.room_id);
    logAudit(db, user, 'ROOM_DELETED', 'rooms', body.room_id, {});
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  if (body.action === 'assign_team' && body.room_id && body.team_id) {
    const room = db.rooms.find((r) => r.id === body.room_id);
    if (!room) return jsonResponse({ error: 'Room not found.' }, 404);
    if (room.status === 'maintenance') return jsonResponse({ error: 'Cannot assign teams to a room under maintenance.' }, 400);
    const currentCount = db.room_allocations.filter(
      (ra) => ra.room_id === room.id && ra.team_id !== body.team_id,
    ).length;
    if (currentCount >= room.capacity) {
      return jsonResponse({ error: `Room ${room.room_code} is at full capacity (${room.capacity}).` }, 409);
    }
    // Remove previous allocation if reassigning (prevents duplicate assignments)
    db.room_allocations = db.room_allocations.filter((ra) => ra.team_id !== body.team_id);
    const allocation = {
      id: generateId('ra'),
      room_id: room.id,
      team_id: body.team_id,
      seat_label: String(body.seat_label ?? '').trim().slice(0, 40),
      assigned_by: user.id,
      assigned_at: now,
    };
    db.room_allocations.push(allocation);
    room.status = currentCount + 1 >= room.capacity ? 'full' : 'available';
    logAudit(db, user, 'ROOM_ASSIGNED', 'room_allocations', allocation.id, {
      room: room.room_code,
      team_id: body.team_id,
    });
    persistStore(db);
    return jsonResponse({ ok: true, allocation });
  }

  if (body.action === 'unassign_team' && body.team_id) {
    const prev = db.room_allocations.find((ra) => ra.team_id === body.team_id);
    db.room_allocations = db.room_allocations.filter((ra) => ra.team_id !== body.team_id);
    if (prev) {
      const room = db.rooms.find((r) => r.id === prev.room_id);
      if (room && room.status === 'full') room.status = 'available';
    }
    logAudit(db, user, 'ROOM_UNASSIGNED', 'room_allocations', body.team_id, {});
    persistStore(db);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Invalid room action.' }, 400);
};
