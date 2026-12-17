import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class CreateSellerAccountDto {
  @ApiProperty({ example: 'seller@sylhetroasters.local' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'SellerPass123!', minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({
    example: 'Karim Ahmed',
    description: 'Defaults to seller contactName if omitted',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  fullName?: string;

  @ApiPropertyOptional({
    default: false,
    description: 'Grant product edit permission immediately on account creation',
  })
  @IsOptional()
  @IsBoolean()
  canEditProducts?: boolean;
}
