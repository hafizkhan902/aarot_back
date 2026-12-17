import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class AddressDto {
  @ApiProperty({ example: '123 Commerce Blvd, Suite 400' })
  @IsString()
  @IsNotEmpty()
  street: string;

  @ApiProperty({ example: 'Chicago' })
  @IsString()
  @IsNotEmpty()
  city: string;

  @ApiPropertyOptional({ example: 'IL' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiProperty({ example: '60601' })
  @IsString()
  @IsNotEmpty()
  postalCode: string;

  @ApiProperty({ example: 'US' })
  @IsString()
  @IsNotEmpty()
  country: string;
}
