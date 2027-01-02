import type { APIRoute } from 'astro';
import { generateId, getStore, logAudit, persistStore } from '@/lib/store';
import { forbiddenResponse, hasAnyRole, jsonResponse, unauthorizedResponse } from '@/lib/auth';
import { hydrateStoreFromSupabase, saveStateSlice } from '@/lib/supabase-state';
import type { RoomStatus } from '@/lib/types';

export const POST: APIRoute = async ({ request, locals }) => {
  const user = locals.user;
  if (!user) return unauthorizedResponse();
  if (!hasAnyRole(user, ['super_admin', 'admin'])) return forbiddenResponse();

  let body: {
    action: 'create_room' | 'update_room' | 'delete_room' | 'assign_team' | 'unassign_team' | 'bulk_assign' | 'rename_room';
    room_id?: string;
    room_code?: string;
    name?: string;
    building?: string;
    floor?: string;
    capacity?: number;
    status?: RoomStatus;
    team_id?: string;
    team_ids?: string[];
    seat_label?: string;
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400);
  }

  const db = getStore();
  await hydrateStoreFromSupabase(db);
  const now = new Date().toISOString();
  const syncRooms = () =>
    Promise.all([
      saveStateSlice('rooms', db.rooms),
      saveStateSlice('room_allocations', db.room_allocations),
    ]);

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
    await syncRooms();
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
    await syncRooms();
    return jsonResponse({ ok: true, room });
  }

  if (body.action === 'delete_room' && body.room_id) {
    const removedAllocCount = db.room_allocations.filter((ra) => ra.room_id === body.room_id).length;
    db.room_allocations = db.room_allocations.filter((ra) => ra.room_id !== body.room_id);
    db.rooms = db.rooms.filter((r) => r.id !== body.room_id);
    logAudit(db, user, 'ROOM_DELETED', 'rooms', body.room_id, { unassignedTeams: removedAllocCount });
    persistStore(db);
    await syncRooms();
    return jsonResponse({ ok: true, unassignedTeams: removedAllocCount });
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
    await syncRooms();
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
    await syncRooms();
    return jsonResponse({ ok: true });
  }

  if (body.action === 'bulk_assign' && Array.isArray(body.team_ids)) {
    const teamIds = Array.from(new Set(body.team_ids.filter(Boolean)));
    if (teamIds.length === 0) {
      return jsonResponse({ error: 'Select at least one team to allocate.' }, 400);
    }
    const code = String(body.room_code ?? '').trim().toUpperCase();
    if (!code) {
      return jsonResponse({ error: 'Room number / code is required.' }, 400);
    }

    let room = db.rooms.find((r) => r.room_code.toUpperCase() === code);
    if (!room) {
      room = {
        id: generateId('rm'),
        room_code: code,
        name: String(body.name ?? `Room ${code}`).trim(),
        building: String(body.building ?? 'PPGIT Main Block').trim(),
        floor: String(body.floor ?? 'Ground Floor').trim(),
        capacity: Math.max(teamIds.length, Number(body.capacity) || teamIds.length),
        status: 'available',
        created_at: now,
        updated_at: now,
      };
      db.rooms.push(room);
    }

    // Remove previous allocations for these teams
    db.room_allocations = db.room_allocations.filter((ra) => !teamIds.includes(ra.team_id));
    for (const tid of teamIds) {
      db.room_allocations.push({
        id: generateId('ra'),
        room_id: room.id,
        team_id: tid,
        seat_label: '',
        assigned_by: user.id,
        assigned_at: now,
      });
    }

    const totalInRoom = db.room_allocations.filter((ra) => ra.room_id === room!.id).length;
    if (room.capacity < totalInRoom) room.capacity = totalInRoom;
    room.status = totalInRoom >= room.capacity ? 'full' : 'available';
    room.updated_at = now;

    logAudit(db, user, 'ROOM_BULK_ASSIGNED', 'room_allocations', room.id, {
      room: room.room_code,
      count: teamIds.length,
    });
    persistStore(db);
    await syncRooms();
    return jsonResponse({ ok: true, room, assigned: teamIds.length });
  }

  if (body.action === 'rename_room' && body.room_id) {
    const room = db.rooms.find((r) => r.id === body.room_id);
    if (!room) return jsonResponse({ error: 'Room not found.' }, 404);
    const nextCode = String(body.room_code ?? '').trim().toUpperCase();
    if (!nextCode) return jsonResponse({ error: 'Room number cannot be empty.' }, 400);
    const conflict = db.rooms.find((r) => r.id !== room.id && r.room_code.toUpperCase() === nextCode);
    if (conflict) return jsonResponse({ error: `Room "${nextCode}" already exists.` }, 409);

    room.room_code = nextCode;
    if (body.name?.trim()) room.name = body.name.trim();
    else room.name = `Room ${nextCode}`;
    if (body.building?.trim()) room.building = body.building.trim();
    if (body.floor?.trim()) room.floor = body.floor.trim();
    room.updated_at = now;

    logAudit(db, user, 'ROOM_RENAMED', 'rooms', room.id, { room_code: nextCode });
    persistStore(db);
    await syncRooms();
    return jsonResponse({ ok: true, room });
  }

  return jsonResponse({ error: 'Invalid room action.' }, 400);
};
