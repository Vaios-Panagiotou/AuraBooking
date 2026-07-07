from pydantic import BaseModel, Field, ConfigDict

# Base values only
class Category_Base(BaseModel):
    name: str = Field(max_length=32, examples=["Art"])
    description: str | None = Field(
        default=None,
        max_length=256,
        description="A brief description of the Category type",
        examples=["Art is the conscious use of skill and creative imagination to express ideas, feelings, or visual forms"])

# Only values needed for Create
class Category_Create(Category_Base):
    pass

# Propably the Return value in every Category Rout
class Category_Response(BaseModel):
    id: int = Field(ge=1)
    name: str
    description: str | None

    model_config = ConfigDict(from_attributes = True)

# Body for when we want to Update something in a Category
class Category_Update(Category_Base):
    pass