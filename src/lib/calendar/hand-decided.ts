// Writers that record a person's decision. Their rows often carry the engine's own date source and
// no lock, so the writer's name is what protects them.
// ('manual_engine_run' is an engine run started by hand, so it is not one of these.)
export const HAND_DECIDED_WRITER = /^(founder_instruction|manual_book_date|manual_verified_correction)/;
