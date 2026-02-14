-- Migration: Atomic staff invite acceptance
-- Prevents race conditions where two simultaneous requests could:
--   1. Both create users with the same email (UNIQUE violation)
--   2. Both insert into club_staff (duplicate staff)
--   3. Accept an already-accepted invite
--
-- The function uses SELECT ... FOR UPDATE to lock the invite row,
-- ensuring only one request can process a given invite at a time.

CREATE OR REPLACE FUNCTION accept_staff_invite(
  p_token UUID,
  p_password_hash TEXT DEFAULT NULL,
  p_first_name TEXT DEFAULT NULL,
  p_last_name TEXT DEFAULT NULL
)
RETURNS TABLE (
  out_user_id UUID,
  out_user_email CITEXT,
  out_user_role user_role,
  out_user_first_name TEXT,
  out_user_last_name TEXT,
  out_is_new_user BOOLEAN,
  out_club_id UUID,
  out_club_name TEXT
) AS $$
DECLARE
  v_invite RECORD;
  v_club RECORD;
  v_user RECORD;
  v_is_new_user BOOLEAN := FALSE;
  v_staff_id UUID;
BEGIN
  -- 1. Lock the invite row to prevent concurrent processing
  SELECT si.*, c.id AS club_id_val, c.name AS club_name, c.owner_user_id
  INTO v_invite
  FROM staff_invites si
  JOIN clubs c ON c.id = si.club_id
  WHERE si.invite_token = p_token
  FOR UPDATE OF si;

  IF v_invite IS NULL THEN
    RAISE EXCEPTION 'Invalid invite token'
      USING ERRCODE = 'P0001'; -- raise_exception
  END IF;

  IF v_invite.accepted_at IS NOT NULL THEN
    RAISE EXCEPTION 'This invite has already been accepted'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_invite.invite_token_expires_at < NOW() THEN
    RAISE EXCEPTION 'This invite has expired. Please request a new one.'
      USING ERRCODE = 'P0001';
  END IF;

  -- 2. Find or create user
  SELECT * INTO v_user
  FROM users
  WHERE LOWER(email) = LOWER(v_invite.invited_email)
    AND deleted_at IS NULL;

  IF v_user IS NULL THEN
    -- New user: require password, first_name, last_name
    IF p_password_hash IS NULL OR p_first_name IS NULL OR p_last_name IS NULL THEN
      RAISE EXCEPTION 'Password, first name, and last name are required for new users'
        USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO users (email, first_name, last_name, password_hash, role, gender, level, points, trust_score)
    VALUES (v_invite.invited_email, p_first_name, p_last_name, p_password_hash, 'USER', 'MALE', 1, 0, 5.00)
    RETURNING * INTO v_user;

    -- Create email auth identity
    INSERT INTO user_auth_identities (user_id, provider, provider_subject)
    VALUES (v_user.id, 'EMAIL', LOWER(v_invite.invited_email));

    v_is_new_user := TRUE;
  END IF;

  -- 3. Prevent adding club owner as staff
  IF v_invite.owner_user_id = v_user.id THEN
    RAISE EXCEPTION 'Cannot add club owner as staff'
      USING ERRCODE = 'P0001';
  END IF;

  -- 4. Add to club_staff (unique constraint will catch duplicates)
  BEGIN
    INSERT INTO club_staff (club_id, user_id, invited_by_user_id)
    VALUES (v_invite.club_id, v_user.id, v_invite.invited_by_user_id)
    RETURNING id INTO v_staff_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'You are already staff at this club'
      USING ERRCODE = '23505';
  END;

  -- 5. Mark invite as accepted and clear token (atomic with above)
  UPDATE staff_invites
  SET accepted_at = NOW(),
      accepted_by_user_id = v_user.id,
      invite_token = NULL
  WHERE id = v_invite.id;

  -- 6. Return result
  RETURN QUERY SELECT
    v_user.id,
    v_user.email,
    v_user.role,
    v_user.first_name,
    v_user.last_name,
    v_is_new_user,
    v_invite.club_id,
    v_invite.club_name;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION accept_staff_invite(UUID, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION accept_staff_invite(UUID, TEXT, TEXT, TEXT) TO service_role;
