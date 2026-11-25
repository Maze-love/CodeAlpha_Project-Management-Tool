export function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid input data",
        details: parsed.error.flatten().fieldErrors,
      });
    }
    req.body = parsed.data;
    return next();
  };
}
