/**
 * Pipelines d'agrégation partagés
 * -------------------------------
 * Ces étapes `$lookup` / `$addFields` / `$unset` étaient dupliquées dans les
 * routes. Les centraliser garantit que les champs enrichis renvoyés
 * (`client_name`, `client_company`, `manager_name`, `assignee_name`, etc.)
 * restent cohérents d'un endpoint à l'autre.
 */

export const PROJECT_ENRICH = [
  { $lookup: { from: 'clients', localField: 'client_id', foreignField: 'id', as: '_client' } },
  { $lookup: { from: 'users', localField: 'manager_id', foreignField: 'id', as: '_manager' } },
  {
    $addFields: {
      client_name: { $ifNull: [{ $arrayElemAt: ['$_client.name', 0] }, null] },
      client_company: { $ifNull: [{ $arrayElemAt: ['$_client.company', 0] }, null] },
      manager_name: { $ifNull: [{ $arrayElemAt: ['$_manager.name', 0] }, null] },
      manager_color: { $ifNull: [{ $arrayElemAt: ['$_manager.avatar_color', 0] }, null] },
    },
  },
  { $unset: ['_client', '_manager', '_id'] },
];

export const TASK_ENRICH = [
  { $lookup: { from: 'clients', localField: 'client_id', foreignField: 'id', as: '_client' } },
  { $lookup: { from: 'projects', localField: 'project_id', foreignField: 'id', as: '_project' } },
  { $lookup: { from: 'users', localField: 'assignee_id', foreignField: 'id', as: '_assignee' } },
  {
    $addFields: {
      client_name: { $ifNull: [{ $arrayElemAt: ['$_client.name', 0] }, null] },
      client_company: { $ifNull: [{ $arrayElemAt: ['$_client.company', 0] }, null] },
      project_name: { $ifNull: [{ $arrayElemAt: ['$_project.name', 0] }, null] },
      assignee_name: { $ifNull: [{ $arrayElemAt: ['$_assignee.name', 0] }, null] },
      assignee_color: { $ifNull: [{ $arrayElemAt: ['$_assignee.avatar_color', 0] }, null] },
      assignee_role: { $ifNull: [{ $arrayElemAt: ['$_assignee.role', 0] }, null] },
    },
  },
  { $unset: ['_client', '_project', '_assignee', '_id'] },
];

export const QUOTE_ENRICH = [
  { $lookup: { from: 'clients', localField: 'client_id', foreignField: 'id', as: '_client' } },
  { $lookup: { from: 'users', localField: 'created_by', foreignField: 'id', as: '_author' } },
  {
    $addFields: {
      client_name: { $ifNull: [{ $arrayElemAt: ['$_client.name', 0] }, null] },
      client_company: { $ifNull: [{ $arrayElemAt: ['$_client.company', 0] }, null] },
      client_email: { $ifNull: [{ $arrayElemAt: ['$_client.email', 0] }, null] },
      client_phone: { $ifNull: [{ $arrayElemAt: ['$_client.phone', 0] }, null] },
      client_address: { $ifNull: [{ $arrayElemAt: ['$_client.address', 0] }, null] },
      client_city: { $ifNull: [{ $arrayElemAt: ['$_client.city', 0] }, null] },
      author_name: { $ifNull: [{ $arrayElemAt: ['$_author.name', 0] }, null] },
    },
  },
  { $unset: ['_client', '_author', '_id'] },
];

/** Version allégée : seule la société cliente est nécessaire (listes/reporting). */
export const QUOTE_CLIENT_ENRICH = [
  { $lookup: { from: 'clients', localField: 'client_id', foreignField: 'id', as: '_client' } },
  { $addFields: { client_company: { $ifNull: [{ $arrayElemAt: ['$_client.company', 0] }, null] } } },
  { $unset: ['_client', '_id'] },
];
