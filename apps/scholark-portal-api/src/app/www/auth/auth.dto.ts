import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsEmail,
	IsIn,
	IsOptional,
	IsString,
	Matches,
	MaxLength,
	MinLength,
} from 'class-validator';

import { SECTION_RETURN_PATH_PATTERN } from '../../core/feature/account/command/send-email/section.return.path';
import type { UserRole } from '../../core/feature/account/query/get.user.roles.query';
import { User } from '../../core/feature/user/model/user.entity';

export class EmailRequestDto {

	@ApiProperty({ example: 'user@example.com' })
	@IsEmail()
	email!: string;

	@ApiPropertyOptional({ maxLength: 200, pattern: SECTION_RETURN_PATH_PATTERN.source })
	@IsOptional()
	@IsString()
	@MaxLength(200)
	@Matches(SECTION_RETURN_PATH_PATTERN)
	backTo?: string;

	@ApiPropertyOptional({ enum: ['en', 'es'] })
	@IsOptional()
	@IsIn(['en', 'es'])
	locale?: 'en' | 'es';

}

export class LoginRequestDto extends EmailRequestDto {

	@ApiProperty({ minLength: 8 })
	@IsString()
	@MaxLength(128)
	@MinLength(8)
	password!: string;

}

export class RegisterRequestDto extends LoginRequestDto {

	@ApiPropertyOptional({ maxLength: 100 })
	@IsOptional()
	@IsString()
	@MaxLength(100)
	firstName?: string;

	@ApiPropertyOptional({ maxLength: 100 })
	@IsOptional()
	@IsString()
	@MaxLength(100)
	lastName?: string;

}

export class TokenRequestDto {

	@ApiProperty()
	@IsString()
	@MinLength(32)
	token!: string;

}

export class ResetPasswordRequestDto extends TokenRequestDto {

	@ApiProperty({ minLength: 8 })
	@IsString()
	@MaxLength(128)
	@MinLength(8)
	password!: string;

}

export class MessageResponseDto {

	@ApiProperty()
	message!: string;

}

export class UserResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty({ format: 'email' })
	email!: string;

	@ApiPropertyOptional({ nullable: true })
	firstName?: string;

	@ApiPropertyOptional({ nullable: true })
	lastName?: string;

	static fromEntity(user: User): UserResponseDto {
		return {
			email: user.email,
			firstName: user.firstName,
			id: user.id!,
			lastName: user.lastName,
		};
	}

}

export class SessionUserResponseDto extends UserResponseDto {

	@ApiProperty({ enum: ['student', 'instructor', 'publisher_member', 'institution_member'], isArray: true })
	roles!: UserRole[];

	static fromUser(user: User, roles: UserRole[]): SessionUserResponseDto {
		return { ...UserResponseDto.fromEntity(user), roles };
	}

}